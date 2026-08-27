import { useEffect, useState } from 'react';

// ===================================================================
// "Banco de dados" do projeto — por enquanto é só o localStorage do navegador.
//
// Por quê existe esse arquivo: o app do organizador e o app do cliente são
// telas completamente separadas (nenhum importa o outro, nenhum tem rota
// pra dentro do outro). Mas os dois precisam enxergar os MESMOS passeios —
// quando um cliente compra uma passagem, o organizador precisa ver isso no
// painel dele. Como não existe backend ainda, usamos o localStorage como um
// "banco" compartilhado só entre abas do mesmo navegador.
//
// Quando vocês tiverem um backend de verdade (API + banco de dados), essas
// duas funções (`ler` e `salvar`) são as únicas que precisam mudar — troque
// por chamadas fetch/axios para sua API e todo o resto do app continua igual.
// ===================================================================

const CHAVE_STORAGE = 'passeioplus:passeios';
const EVENTO_LOCAL = 'passeioplus:passeios-atualizados';

function ler() {
  try {
    const bruto = localStorage.getItem(CHAVE_STORAGE);
    return bruto ? JSON.parse(bruto) : [];
  } catch {
    return [];
  }
}

function salvar(passeios) {
  localStorage.setItem(CHAVE_STORAGE, JSON.stringify(passeios));
  // avisa outros componentes montados na MESMA aba (o evento 'storage' do
  // navegador só dispara em OUTRAS abas, então isso cobre o caso de o próprio
  // organizador ter as telas dele abertas em duas partes ao mesmo tempo)
  window.dispatchEvent(new Event(EVENTO_LOCAL));
}

// Hook usado tanto pelo OrganizadorApp quanto pelo ClienteApp.
// Funciona como um useState normal, mas o valor fica persistido e sincronizado.
export function usePasseios() {
  const [passeios, setPasseiosState] = useState(() => ler());

  useEffect(() => {
    function sincronizar() {
      setPasseiosState(ler());
    }
    window.addEventListener('storage', sincronizar); // mudança em outra aba/janela
    window.addEventListener(EVENTO_LOCAL, sincronizar); // mudança na mesma aba
    return () => {
      window.removeEventListener('storage', sincronizar);
      window.removeEventListener(EVENTO_LOCAL, sincronizar);
    };
  }, []);

  function setPasseios(atualizarOuValor) {
    setPasseiosState((atual) => {
      const novo = typeof atualizarOuValor === 'function' ? atualizarOuValor(atual) : atualizarOuValor;
      salvar(novo);
      return novo;
    });
  }

  return [passeios, setPasseios];
}
