// Faz o papel da empresa no fluxo (DS-03): entra pela API e aceita as solicitações pendentes.
// Usa só o http e o json do Maestro; nada sai da máquina, a API é a local do seed.
const login = http.post(`${API}/auth/login`, {
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: EMAIL_EMPRESA, senha: SENHA }),
});
const token = json(login.body).accessToken;
const auth = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
const pendentes = json(http.get(`${API}/solicitacoes?status=PENDENTE`, { headers: auth }).body);
let aceitas = 0;
for (const s of pendentes) {
  const r = http.post(`${API}/solicitacoes/${s.id}/aceite`, { headers: auth, body: '{}' });
  if (r.ok) aceitas += 1;
}
output.aceitas = aceitas;
