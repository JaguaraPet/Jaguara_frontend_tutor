import { useEffect, useMemo, useRef } from 'react';
import type { ComponentType, Ref } from 'react';
import { Platform, View } from 'react-native';
import { WebView } from 'react-native-webview';
import type { WebViewProps } from 'react-native-webview';
import { criarEstilos } from '../tema/estilos';
import { cores } from '../tema/tokens';
import type { Ponto } from './passeio';

// O tipo de classe do WebView não casa com o React 19; usado como componente comum.
const WebViewNativo = WebView as unknown as ComponentType<WebViewProps & { ref?: Ref<WebView> }>;

export interface MarcaNoMapa {
  tipo: 'XIXI' | 'COCO';
  /** Sem GPS na hora da marca, ela só conta e não aparece no mapa. */
  lat?: number;
  lng?: number;
}

/**
 * Página do mapa (OpenStreetMap com Leaflet). Recebe o trajeto e as marcas por `atualizar(...)`,
 * chamada pelo app a cada ponto novo, sem recarregar a página.
 */
function paginaDoMapa(cor: string) {
  return `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<style>html,body,#m{height:100%;margin:0}.marca{font:700 11px sans-serif;color:#fff;border-radius:50%;width:22px;height:22px;display:flex;align-items:center;justify-content:center;border:2px solid #fff}</style>
</head><body><div id="m"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
var mapa=L.map('m',{zoomControl:false,attributionControl:true}).setView([-23.55,-46.63],16);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap'}).addTo(mapa);
var linha=L.polyline([],{color:'${cor}',weight:5}).addTo(mapa);var grupo=L.layerGroup().addTo(mapa);var aqui=null;
function icone(t){return L.divIcon({className:'',html:'<div class="marca" style="background:'+(t==='XIXI'?'#E0A800':'#8B5A2B')+'">'+(t==='XIXI'?'X':'C')+'</div>',iconSize:[22,22]});}
window.atualizar=function(d){try{linha.setLatLngs(d.trajeto);grupo.clearLayers();(d.marcas||[]).forEach(function(m){if(typeof m.lat!=="number")return;L.marker([m.lat,m.lng],{icon:icone(m.tipo)}).addTo(grupo);});
if(d.trajeto.length){var u=d.trajeto[d.trajeto.length-1];if(!aqui){aqui=L.circleMarker(u,{radius:7,color:'#fff',weight:3,fillColor:'${cor}',fillOpacity:1}).addTo(mapa);}else{aqui.setLatLng(u);}
if(d.seguir){mapa.setView(u,Math.max(mapa.getZoom(),16));}else if(d.trajeto.length>1){mapa.fitBounds(linha.getBounds(),{padding:[24,24]});}else{mapa.setView(u,17);}}}catch(e){}};
window.addEventListener('message',function(e){try{window.atualizar(typeof e.data==='string'?JSON.parse(e.data):e.data);}catch(x){}});
</script></body></html>`;
}

/**
 * Mapa do passeio: o trajeto em linha, o ponto atual e as marcas de xixi (X) e cocô (C). No
 * celular, dentro de um WebView; no app web, num iframe. `seguir` centraliza no ponto atual.
 */
export function MapaDoPasseio({
  trajeto,
  marcas,
  seguir = false,
  altura = 260,
}: {
  trajeto: Ponto[];
  marcas: MarcaNoMapa[];
  seguir?: boolean;
  altura?: number;
}) {
  const pagina = useMemo(() => paginaDoMapa(cores.secundaria), []);
  const webview = useRef<WebView>(null);
  const iframe = useRef<HTMLIFrameElement | null>(null);
  const dados = JSON.stringify({ trajeto, marcas, seguir });

  function enviar() {
    if (Platform.OS === 'web') iframe.current?.contentWindow?.postMessage(dados, '*');
    else webview.current?.injectJavaScript(`window.atualizar && window.atualizar(${dados}); true;`);
  }

  useEffect(enviar);

  return (
    <View style={[estilos.caixa, { height: altura }]} accessible accessibilityLabel="Mapa do passeio">
      {Platform.OS === 'web' ? (
        <iframe ref={iframe} srcDoc={pagina} title="Mapa do passeio" style={{ border: 0, width: '100%', height: '100%' }} onLoad={enviar} />
      ) : (
        <WebViewNativo ref={webview} originWhitelist={['*']} source={{ html: pagina }} onLoadEnd={enviar} javaScriptEnabled scrollEnabled={false} />
      )}
    </View>
  );
}

const estilos = criarEstilos(() => ({
  caixa: { alignSelf: 'stretch', borderRadius: 16, overflow: 'hidden', backgroundColor: cores.superficie },
}));
