// Funções e componentes puros, sem estado — reutilizados tanto pelo app do organizador
// quanto pelo app do cliente. Não importa nada de um app dentro do outro.

// Ícone de cadeira reutilizado por todos os assentos (evita repetir o SVG dezenas de vezes)
export function CadeiraIcon() {
  return (
    <svg className="chair" viewBox="0 0 32 32">
      <path d="M9 3a4 4 0 0 1 4-3h6a4 4 0 0 1 4 3l1.2 9.2H7.8L9 3Z" />
      <rect x="3" y="13" width="4.5" height="13" rx="2.2" />
      <rect x="24.5" y="13" width="4.5" height="13" rx="2.2" />
      <rect x="7.5" y="17" width="17" height="11" rx="3.5" />
    </svg>
  );
}

// QR Code "de mentira": gera um padrão visual estável a partir de um texto (sem lib externa,
// não é escaneável de verdade — pra isso seria preciso uma lib de geração de QR + um backend)
export function QRCodeFake({ value }) {
  let seed = 0;
  for (let i = 0; i < value.length; i++) seed = (seed * 31 + value.charCodeAt(i)) % 100000;
  const celulas = [];
  for (let i = 0; i < 100; i++) {
    seed = (seed * 9301 + 49297) % 233280;
    celulas.push(seed / 233280 > 0.52);
  }
  return (
    <svg className="qr-fake" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="100" height="100" fill="#fff" />
      {celulas.map((on, i) => {
        const x = (i % 10) * 10, y = Math.floor(i / 10) * 10;
        const cantoTL = x < 22 && y < 22, cantoTR = x > 77 && y < 22, cantoBL = x < 22 && y > 77;
        if (cantoTL || cantoTR || cantoBL) return null;
        return on ? <rect key={i} x={x} y={y} width="10" height="10" fill="#0c2f34" /> : null;
      })}
      {[[2, 2], [68, 2], [2, 68]].map(([x, y], i) => (
        <g key={i}>
          <rect x={x} y={y} width="30" height="30" fill="none" stroke="#0c2f34" strokeWidth="5" />
          <rect x={x + 9} y={y + 9} width="12" height="12" fill="#0c2f34" />
        </g>
      ))}
    </svg>
  );
}

// Cria a lista de assentos de um passeio (1 até o total de vagas)
export function gerarAssentos(vagasTotal) {
  return Array.from({ length: vagasTotal }, (_, i) => ({ numero: i + 1, status: 'disponivel' }));
}

// Transforma "R$ 180,00" em 180 (número), pra poder fazer conta com o preço
export function parsePreco(texto) {
  if (!texto) return 0;
  const limpo = texto.replace(/[^\d,]/g, '').replace(',', '.');
  return parseFloat(limpo) || 0;
}

// Divide uma lista de assentos em fileiras de 4 (2 + corredor + 2), última fileira mais curta ao final
export function agruparEmFileiras(assentos) {
  const linhas = [];
  for (let i = 0; i < assentos.length; i += 4) linhas.push(assentos.slice(i, i + 4));
  return linhas;
}

// Gera um código de ingresso único (usado pelo QR/código manual de embarque)
export function gerarCodigoIngresso() {
  return 'PSE-' + Math.random().toString(36).slice(2, 8).toUpperCase();
}
