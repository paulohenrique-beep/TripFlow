import { useState,useEffect } from 'react';
import { supabase } from './supabase';
import { useParams } from 'react-router-dom';
import './theme.css';
import './ClienteApp.css';
import { usePasseios } from './store';
import { CadeiraIcon, QRCodeFake, gerarAssentos, parsePreco, agruparEmFileiras, gerarCodigoIngresso } from './utils';

// Este é o app que o passageiro acessa através do link de divulgação (/passeio/:id).
// Ele não importa nada do OrganizadorApp e não existe nenhuma rota daqui pra lá —
// a única coisa que os dois compartilham são os dados salvos em `usePasseios()`.
function ClienteApp() {
  const { id } = useParams();
const [passeios, setPasseios] = usePasseios();
const [passeio, setPasseio] = useState(null);
const [carregandoPasseio, setCarregandoPasseio] = useState(true);

useEffect(() => {
  async function carregarPasseio() {
   const { data, error } = await supabase
  .from('passeios')
  .select('*')
  .eq('id', id)
  .maybeSingle();

    if (error) {
      console.error('Erro ao carregar passeio:', error);
      setCarregandoPasseio(false);
      return;
    }

    setPasseio({
      id: data.id,
      nome: data.nome,
      origem: '',
      destino: data.destino,
      data: data.data_passeio,
      hora: data.horario_saida,
      preco: String(data.preco),
      vagasTotal: data.total_vagas,
      vagasVendidas: 0,
      valorVendido: 0,
      descricao: data.descricao || '',
      incluidos: {},
      foto: data.foto || '',
      pontosEmbarque: [],
      passageiros: [],
    });

    setCarregandoPasseio(false);
  }

  carregarPasseio();
}, [id]);

useEffect(() => {
  async function carregarAssentos() {
    if (!id) return;

    const { data, error } = await supabase
      .from('assentos')
      .select('*')
      .eq('passeio_id', id)
      .order('numero', { ascending: true });

    if (error) {
      console.error('Erro ao carregar assentos:', error);
      return;
    }

    console.log('Assentos carregados:', data);
    setAssentosDisponiveis(data || []);
  }

  carregarAssentos();
}, [id]);

useEffect(() => {
  async function carregarReservas() {
    if (!id) return;

    const { data, error } = await supabase
      .from('reservas')
      .select('*')
      .eq('passeio_id', id)
      .eq('status', 'confirmada');

    if (error) {
      console.error('Erro ao carregar reservas:', error);
      return;
    }

    console.log('Reservas carregadas:', data);
    setReservas(data || []);
  }

  carregarReservas();
}, [id]);

  const [tela, setTela] = useState('detalhes'); // 'detalhes' | 'quantidade' | 'assentos' | 'embarque' | 'resumo' | 'pagamento' | 'aprovado' | 'ingresso'
  const [qtd, setQtd] = useState(1);
  const [assentosSelecionados, setAssentosSelecionados] = useState([]); // números dos assentos escolhidos
  const [assentosDisponiveis, setAssentosDisponiveis] = useState([]);
  const [reservas, setReservas] = useState([]);
  const [dadosPassageiros, setDadosPassageiros] = useState({}); // { [numeroAssento]: { nome, telefone } }
  const [pontoEmbarque, setPontoEmbarque] = useState('');
  const [metodoPagamento, setMetodoPagamento] = useState('pix'); // 'pix' | 'cartao'
  const [ingressoConfirmado, setIngressoConfirmado] = useState(null); // passageiros confirmados após pagamento

  if (carregandoPasseio) {
  return <div>Carregando passeio...</div>;
}

  // Link inválido, passeio removido ou id incorreto
  if (!passeio) {
    return (
      <div className="cliente-screen" style={{ paddingTop: 80 }}>
        <div className="content" style={{ textAlign: 'center' }}>
          <p className="eyebrow">Ops</p>
          <h1>Link não <em>encontrado.</em></h1>
          <p className="lede" style={{ margin: '0 auto' }}>Esse passeio não existe mais ou o link está incorreto. Confira com quem te enviou o link.</p>
        </div>
      </div>
    );
  }

  const vagasRestantes = passeio.vagasTotal - passeio.vagasVendidas;
  const precoUnit = parsePreco(passeio.preco);

  function iniciarCompra() {
    setQtd(1);
    setAssentosSelecionados([]);
    setDadosPassageiros({});
    setPontoEmbarque('');
    setMetodoPagamento('pix');
    setTela('quantidade');
  }

  function alterarQtd(delta) {
    setQtd((q) => {
      const novo = q + delta;
      if (novo < 1) return 1;
      if (novo > vagasRestantes) return vagasRestantes || 1;
      return novo;
    });
  }

  function alternarAssento(numero, ocupado) {
    if (ocupado) return;
    setAssentosSelecionados((prev) => {
      if (prev.includes(numero)) return prev.filter((n) => n !== numero);
      if (prev.length >= qtd) return prev;
      return [...prev, numero].sort((a, b) => a - b);
    });
  }

  function atualizarDadoPassageiro(numero, campo, valor) {
    setDadosPassageiros((prev) => ({ ...prev, [numero]: { ...prev[numero], [campo]: valor } }));
  }

  const dadosCompletos = assentosSelecionados.length === qtd &&
    assentosSelecionados.every((n) => (dadosPassageiros[n]?.nome || '').trim() !== '');

  // Ao "pagar", os passageiros entram de fato no passeio — o organizador vê isso na hora
  async function confirmarPagamento(e) {
    const { data: sessao } = await supabase.auth.getSession();

console.log('Sessão do cliente:', sessao);

  e.preventDefault();

  const novasReservas = assentosSelecionados.map((numero) => {
    const assento = assentosDisponiveis.find(
      (a) => a.numero === numero
    );

    return {
      passeio_id: passeio.id,
      assento_id: assento.id,
      nome_cliente: dadosPassageiros[numero]?.nome || 'Passageiro',
      cpf_cliente: dadosPassageiros[numero]?.cpf || '',
      telefone_cliente: dadosPassageiros[numero]?.telefone || '',
      email_cliente: dadosPassageiros[numero]?.email || '',
      status: 'confirmada',
    };
  });

  const { error } = await supabase
  .from('reservas')
  .insert(novasReservas);


  if (error) {
    console.error('Erro ao salvar reserva:', error);
    alert('Erro ao confirmar a reserva.');
    return;
  }

  console.log('Reservas salvas no Supabase!');

  const novosPassageiros = assentosSelecionados.map((numero) => ({
    nome: dadosPassageiros[numero]?.nome || 'Passageiro',
    telefone: dadosPassageiros[numero]?.telefone || '',
    assento: numero,
    pago: true,
    embarcado: false,
    codigo: gerarCodigoIngresso(),
    pontoEmbarque,
  }));

  setPasseios(
    passeios.map((p) =>
      p.id === passeio.id
        ? {
            ...p,
            vagasVendidas:
              p.vagasVendidas + novosPassageiros.length,
            valorVendido:
              p.valorVendido +
              novosPassageiros.length * precoUnit,
            passageiros: [
              ...(p.passageiros || []),
              ...novosPassageiros,
            ],
          }
        : p
    )
  );

  setIngressoConfirmado(novosPassageiros);
  setTela('aprovado');
}

  return (
    <>
      {tela === 'detalhes' && (
        <div className="cliente-detalhes">
          <div
            className="cliente-hero"
            style={passeio.foto ? { backgroundImage: `url(${passeio.foto})` } : { background: 'linear-gradient(135deg, #0f5560, #1a7b82, #7fd8c9)' }}
          >
            <div className="topbar">
              <div className="brand-mark">PASSEIO<span className="plus">+</span></div>
              <div style={{ width: 36 }}></div>
            </div>
            <div className="cliente-preco-badge">
              <div className="lbl">A partir de</div>
              <div className="val">R$ {precoUnit.toLocaleString('pt-BR')}</div>
            </div>
          </div>

          <div className="cliente-sheet">
            <div className="cliente-titulo">{passeio.nome || `${passeio.origem} → ${passeio.destino}`}</div>

            <div className="cliente-route-row">
              <span className="city">{passeio.origem}</span>
              <span className="arrow">→</span>
              <span className="city">{passeio.destino}</span>
              <span className="datahora">{passeio.data}{passeio.hora ? ` · ${passeio.hora}` : ''}</span>
            </div>

            <div className="cliente-chips">
              {passeio.incluidos?.transporte && <span className="cliente-chip">🚌 Transporte</span>}
              {passeio.incluidos?.guia && <span className="cliente-chip">🧭 Guia</span>}
              {passeio.incluidos?.alimentacao && <span className="cliente-chip">🍽 Alimentação</span>}
              {passeio.incluidos?.outros && <span className="cliente-chip">✨ Outros</span>}
              <span className="cliente-chip">💺 {vagasRestantes} vagas restantes</span>
            </div>

            {passeio.descricao && (
              <>
                <p className="cliente-desc-title">Sobre o passeio</p>
                <p className="cliente-desc">{passeio.descricao}</p>
              </>
            )}

            {passeio.pontosEmbarque?.length > 0 && (
              <>
                <p className="cliente-desc-title">Pontos de embarque</p>
                <div className="embarque-preview">
                  {passeio.pontosEmbarque.map((ponto, i) => (
                    <div className="embarque-preview-item" key={i}><span className="pin">📍</span> {ponto}</div>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="cliente-cta">
            <div className="cliente-cta-inner">
              <div className="cliente-cta-preco">
                <div className="lbl">Por pessoa</div>
                <div className="val">R$ {precoUnit.toLocaleString('pt-BR')}</div>
              </div>
              <button className="btn-quero-ir" disabled={vagasRestantes <= 0} onClick={iniciarCompra}>
                {vagasRestantes <= 0 ? 'Esgotado' : 'Quero ir →'}
              </button>
            </div>
          </div>
        </div>
      )}

      {tela === 'quantidade' && (
        <div className="cliente-screen">
          <div className="topbar">
            <a className="back" href="#" onClick={(e) => { e.preventDefault(); setTela('detalhes'); }}>‹ Voltar</a>
            <div className="brand-mark">PASSEIO<span className="plus">+</span></div>
          </div>
          <div className="step-track">
            <div className="step-dot done"></div><div className="step-dot"></div><div className="step-dot"></div>
            <div className="step-dot"></div><div className="step-dot"></div><div className="step-dot"></div>
          </div>

          <div className="content">
            <p className="eyebrow">Passo 1 de 6</p>
            <h1>Quantas pessoas <em>vão?</em></h1>
            <p className="lede">{passeio.origem} → {passeio.destino} · {passeio.data}</p>

            <div className="qtd-card">
              <div className="qtd-label">Passageiros</div>
              <div className="qtd-stepper">
                <button type="button" className="qtd-btn" onClick={() => alterarQtd(-1)} disabled={qtd <= 1}>−</button>
                <div className="qtd-num">{qtd}</div>
                <button type="button" className="qtd-btn" onClick={() => alterarQtd(1)} disabled={qtd >= vagasRestantes}>+</button>
              </div>
              <div className="qtd-vagas">{vagasRestantes} vagas disponíveis nesse passeio</div>
            </div>

            <div className="qtd-subtotal">
              <span className="k">Subtotal</span>
              <span className="v">R$ {(qtd * precoUnit).toLocaleString('pt-BR')}</span>
            </div>
          </div>

          <div className="fab">
            <div className="fab-inner">
              <button
                className="btn-publicar"
                onClick={() => { setAssentosSelecionados([]); setDadosPassageiros({}); setTela('assentos'); }}
              >
                Continuar →
              </button>
            </div>
          </div>
        </div>
      )}

      {tela === 'assentos' && (() => {
        const assentos = assentosDisponiveis;

        const ocupados = new Set(
  assentosDisponiveis
    .filter((assento) => assento.status === 'ocupado')
    .map((assento) => assento.numero)
);

        const linhas = agruparEmFileiras(assentos);

        return (
          <div className="cliente-screen">
            <div className="topbar">
              <a className="back" href="#" onClick={(e) => { e.preventDefault(); setTela('quantidade'); }}>‹ Voltar</a>
              <div className="brand-mark">PASSEIO<span className="plus">+</span></div>
            </div>
            <div className="step-track">
              <div className="step-dot done"></div><div className="step-dot done"></div><div className="step-dot"></div>
              <div className="step-dot"></div><div className="step-dot"></div><div className="step-dot"></div>
            </div>

            <div className="content">
              <p className="eyebrow">Passo 2 de 6</p>
              <h1>Escolha os <em>assentos.</em></h1>
              <p className="contador-selecao">Selecionados: <strong>{assentosSelecionados.length} / {qtd}</strong></p>

              <div className="legend">
                <div className="legend-item"><span className="legend-dot av"></span> Disponível</div>
                <div className="legend-item"><span className="legend-dot oc"></span> Ocupado</div>
                <div className="legend-item"><span className="legend-dot sel"></span> Selecionado</div>
              </div>

              <div className="bus">
                <div className="bus-front">Frente do ônibus</div>
                <div className="seat-grid">
                  {linhas.map((linha, idx) => {
                    const renderAssento = (assento) => {
                      const ocupado = ocupados.has(assento.numero);
                      const selecionado = assentosSelecionados.includes(assento.numero);
                      const classe = selecionado ? 'selected' : ocupado ? 'occupied' : 'available';
                      return (
                        <div key={assento.numero} className={`seat ${classe}`} onClick={() => alternarAssento(assento.numero, ocupado)}>
                          <CadeiraIcon />
                          <span className="num">{String(assento.numero).padStart(2, '0')}</span>
                        </div>
                      );
                    };
                    if (linha.length < 4) {
                      return (
                        <div className="seat-row last-row" key={idx}>
                          <div className="seat-pair">{linha.map(renderAssento)}</div>
                        </div>
                      );
                    }
                    const [a1, a2, a3, a4] = linha;
                    return (
                      <div className="seat-row" key={idx}>
                        <div className="seat-pair">{[a1, a2].map(renderAssento)}</div>
                        <div className="aisle"><div className="aisle-line"></div></div>
                        <div className="seat-pair">{[a3, a4].map(renderAssento)}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <p className="detail-label">Dados dos passageiros</p>
              {assentosSelecionados.length === 0 ? (
                <p className="empty-hint">Selecione os assentos acima para preencher os dados.</p>
              ) : (
                assentosSelecionados.map((numero) => (
                  <div className="passageiro-form-card" key={numero}>
                    <div className="passageiro-form-head">
                      <div className="seat-num">{String(numero).padStart(2, '0')}</div>
                      <div className="txt">Assento {String(numero).padStart(2, '0')}</div>
                    </div>
                    <div className="field">
                      <label>Nome completo</label>
                      <div className="input-wrap">
                        <input
                          type="text"
                          placeholder="Nome do passageiro"
                          value={dadosPassageiros[numero]?.nome || ''}
                          onChange={(e) => atualizarDadoPassageiro(numero, 'nome', e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="field">
                      <label>Telefone</label>
                      <div className="input-wrap">
                        <input
                          type="text"
                          placeholder="(00) 00000-0000"
                          value={dadosPassageiros[numero]?.telefone || ''}
                          onChange={(e) => atualizarDadoPassageiro(numero, 'telefone', e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="fab">
              <div className="fab-inner">
                <button
                  className="btn-publicar"
                  disabled={!dadosCompletos}
                  style={!dadosCompletos ? { opacity: 0.45, cursor: 'not-allowed' } : {}}
                  onClick={() => setTela('embarque')}
                >
                  Continuar →
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {tela === 'embarque' && (
        <div className="cliente-screen">
          <div className="topbar">
            <a className="back" href="#" onClick={(e) => { e.preventDefault(); setTela('assentos'); }}>‹ Voltar</a>
            <div className="brand-mark">PASSEIO<span className="plus">+</span></div>
          </div>
          <div className="step-track">
            <div className="step-dot done"></div><div className="step-dot done"></div><div className="step-dot done"></div>
            <div className="step-dot"></div><div className="step-dot"></div><div className="step-dot"></div>
          </div>

          <div className="content">
            <p className="eyebrow">Passo 3 de 6</p>
            <h1>Ponto de <em>embarque.</em></h1>
            <p className="lede">Escolha onde você vai subir no ônibus.</p>

            {(passeio.pontosEmbarque?.length || 0) === 0 ? (
              <div className="radio-list">
                <div className={`radio-item ${pontoEmbarque === 'A combinar' ? 'checked' : ''}`} onClick={() => setPontoEmbarque('A combinar')}>
                  <div className="radio-dot"></div>
                  <span className="txt">A combinar com o organizador</span>
                </div>
              </div>
            ) : (
              <div className="radio-list">
                {passeio.pontosEmbarque.map((ponto, i) => (
                  <div key={i} className={`radio-item ${pontoEmbarque === ponto ? 'checked' : ''}`} onClick={() => setPontoEmbarque(ponto)}>
                    <div className="radio-dot"></div>
                    <span className="txt">{ponto}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="fab">
            <div className="fab-inner">
              <button
                className="btn-publicar"
                disabled={pontoEmbarque === ''}
                style={pontoEmbarque === '' ? { opacity: 0.45, cursor: 'not-allowed' } : {}}
                onClick={() => setTela('resumo')}
              >
                Continuar →
              </button>
            </div>
          </div>
        </div>
      )}

      {tela === 'resumo' && (() => {
        const total = precoUnit * assentosSelecionados.length;
        return (
          <div className="cliente-screen">
            <div className="topbar">
              <a className="back" href="#" onClick={(e) => { e.preventDefault(); setTela('embarque'); }}>‹ Voltar</a>
              <div className="brand-mark">PASSEIO<span className="plus">+</span></div>
            </div>
            <div className="step-track">
              <div className="step-dot done"></div><div className="step-dot done"></div><div className="step-dot done"></div>
              <div className="step-dot done"></div><div className="step-dot"></div><div className="step-dot"></div>
            </div>

            <div className="content">
              <p className="eyebrow">Passo 4 de 6</p>
              <h1>Resumo da <em>reserva.</em></h1>

              <div className="summary-card">
                <div className="route">
                  <div><div className="city">{passeio.origem}</div><div className="sub">Embarque</div></div>
                  <div className="arrow"><span className="line"></span>→<span className="line"></span></div>
                  <div style={{ textAlign: 'right' }}><div className="city">{passeio.destino}</div><div className="sub">Destino</div></div>
                </div>

                <div className="resumo-linha"><span className="k">Data</span><span className="v">{passeio.data}{passeio.hora ? ` · ${passeio.hora}` : ''}</span></div>
                <div className="resumo-linha"><span className="k">Passageiros</span><span className="v">{assentosSelecionados.length}</span></div>
                <div className="resumo-linha">
                  <span className="k">Assentos</span>
                  <span className="v">{assentosSelecionados.map((n) => String(n).padStart(2, '0')).join(', ')}</span>
                </div>
                {assentosSelecionados.map((n) => (
                  <div className="resumo-linha" key={n}>
                    <span className="k">Assento {String(n).padStart(2, '0')}</span>
                    <span className="v">{dadosPassageiros[n]?.nome}</span>
                  </div>
                ))}
                <div className="resumo-linha"><span className="k">Ponto de embarque</span><span className="v">{pontoEmbarque}</span></div>

                <div className="resumo-total">
                  <span className="k">Total</span>
                  <span className="v">R$ {total.toLocaleString('pt-BR')}</span>
                </div>
              </div>
            </div>

            <div className="fab">
              <div className="fab-inner">
                <button className="btn-publicar" onClick={() => setTela('pagamento')}>Ir para pagamento →</button>
              </div>
            </div>
          </div>
        );
      })()}

      {tela === 'pagamento' && (() => {
        const total = precoUnit * assentosSelecionados.length;
        return (
          <form className="cliente-screen" onSubmit={confirmarPagamento}>
            <div className="topbar">
              <a className="back" href="#" onClick={(e) => { e.preventDefault(); setTela('resumo'); }}>‹ Voltar</a>
              <div className="brand-mark">PASSEIO<span className="plus">+</span></div>
            </div>
            <div className="step-track">
              <div className="step-dot done"></div><div className="step-dot done"></div><div className="step-dot done"></div>
              <div className="step-dot done"></div><div className="step-dot done"></div><div className="step-dot"></div>
            </div>

            <div className="content">
              <p className="eyebrow">Passo 5 de 6</p>
              <h1>Pagamento</h1>
              <p className="lede">Total a pagar: <strong style={{ color: 'var(--cream)' }}>R$ {total.toLocaleString('pt-BR')}</strong></p>

              <div className="metodo-pagamento">
                <div className={`metodo-btn ${metodoPagamento === 'pix' ? 'ativo' : ''}`} onClick={() => setMetodoPagamento('pix')}>
                  <span className="ic">📱</span> Pix
                </div>
                <div className={`metodo-btn ${metodoPagamento === 'cartao' ? 'ativo' : ''}`} onClick={() => setMetodoPagamento('cartao')}>
                  <span className="ic">💳</span> Cartão
                </div>
              </div>

              {metodoPagamento === 'pix' ? (
                <div className="pix-box">
                  <QRCodeFake value={`pix-${passeio.id}-${total}`} />
                  <p className="hint">Escaneie o código Pix para pagar. Este é um ambiente de demonstração — nenhuma cobrança real é feita.</p>
                </div>
              ) : (
                <>
                  <div className="field">
                    <label>Número do cartão</label>
                    <div className="input-wrap"><input type="text" placeholder="0000 0000 0000 0000" required /></div>
                  </div>
                  <div className="row-2">
                    <div className="field">
                      <label>Validade</label>
                      <div className="input-wrap"><input type="text" placeholder="MM/AA" required /></div>
                    </div>
                    <div className="field">
                      <label>CVV</label>
                      <div className="input-wrap"><input type="text" placeholder="000" required /></div>
                    </div>
                  </div>
                  <div className="field">
                    <label>Nome impresso no cartão</label>
                    <div className="input-wrap"><input type="text" placeholder="Como está no cartão" required /></div>
                  </div>
                </>
              )}
            </div>

            <div className="fab">
              <div className="fab-inner">
                <button type="submit" className="btn-publicar">Pagar R$ {total.toLocaleString('pt-BR')}</button>
              </div>
            </div>
          </form>
        );
      })()}

      {tela === 'aprovado' && ingressoConfirmado && (
        <div className="cliente-sucesso">
          <div className="sucesso-icone">✓</div>
          <h1>Pagamento <em style={{ color: 'var(--orange)', fontStyle: 'italic' }}>aprovado!</em></h1>
          <p>Sua reserva foi confirmada. Seu ingresso com QR Code já está pronto para ser usado no embarque.</p>
          <div className="fab-inner" style={{ maxWidth: 320 }}>
            <button className="btn-publicar" onClick={() => setTela('ingresso')}>Ver meu ingresso →</button>
          </div>
        </div>
      )}

      {tela === 'ingresso' && ingressoConfirmado && (
        <div className="cliente-sucesso" style={{ background: 'radial-gradient(circle at 50% 0%, #123c42 0%, #06181a 65%)', paddingTop: 50 }}>
          {ingressoConfirmado.map((passageiro, i) => (
            <div className="ingresso-card" key={i}>
              <div className="ingresso-brand">PASSEIO<span className="plus">+</span></div>
              <div className="ingresso-qr"><QRCodeFake value={passageiro.codigo} /></div>
              <div className="ingresso-nome">{passageiro.nome}</div>
              <div className="ingresso-codigo">{passageiro.codigo}</div>
              <div className="ingresso-perfuro"></div>
              <div className="ticket-row"><span className="k">Rota</span><span className="v">{passeio.origem} → {passeio.destino}</span></div>
              <div className="ticket-row"><span className="k">Data</span><span className="v">{passeio.data}{passeio.hora ? ` · ${passeio.hora}` : ''}</span></div>
              <div className="ticket-row"><span className="k">Assento</span><span className="v">{String(passageiro.assento).padStart(2, '0')}</span></div>
              <div className="ticket-row"><span className="k">Embarque</span><span className="v">{passageiro.pontoEmbarque}</span></div>
            </div>
          ))}
          <div style={{ width: '100%', maxWidth: 386 }}>
            <button className="btn-baixar" onClick={(e) => e.preventDefault()}>⬇ Baixar ingresso</button>
            <button className="btn-fechar-ingresso" onClick={(e) => e.preventDefault()}>Concluir</button>
          </div>
        </div>
      )}
    </>
  );
}

export default ClienteApp;
