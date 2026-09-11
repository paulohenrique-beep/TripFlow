import { supabase } from "./supabase";
import { useState, useEffect } from 'react';
import './theme.css';
import './OrganizadorApp.css';
import { usePasseios } from './store';
import { CadeiraIcon, gerarAssentos, parsePreco, agruparEmFileiras } from './utils';

// Este é o app que só o organizador acessa (rota /organizador). Ele não importa,
// não referencia e não tem nenhum caminho de navegação para dentro do ClienteApp —
// a única "ponte" entre os dois é o link que o organizador divulga (/passeio/:id)
// e os dados salvos em `usePasseios()`, que os dois apps leem/gravam.
function OrganizadorApp() {

  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erroLogin, setErroLogin] = useState('');
  const [carregandoLogin, setCarregandoLogin] = useState(false);

  async function entrar() {
    setErroLogin('');
    setCarregandoLogin(true);

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password: senha,
    });

    setCarregandoLogin(false);

    if (error) {
      setErroLogin('E-mail ou senha incorretos.');
      console.error(error);
      return;
    }

    setTela('painel');
  }
  const [tela, setTela] = useState('login'); // 'login' | 'painel' | 'novo' | 'gerenciar' | 'editar' | 'assentos' | 'passageiros' | 'embarque' | 'financeiro'

  // Lista de passeios do vendedor — vem do "banco" compartilhado (hoje é o localStorage)
  const [passeios, setPasseios] = usePasseios();

  useEffect(() => {
  async function carregarPasseios() {
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return;

    const { data: usuario } = await supabase
      .from('usuarios')
      .select('id')
      .eq('auth_id', user.id)
      .single();

    if (!usuario) return;

    const { data, error } = await supabase
      .from('passeios')
      .select('*')
      .eq('organizador_id', usuario.id)
      .order('criado_em', { ascending: false });

    if (error) {
      console.error('Erro ao carregar passeios:', error);
      return;
    }

    console.log('Passeios carregados do Supabase:', data);

    setPasseios(
  data.map((p) => ({
    id: p.id,
    nome: p.nome,
    origem: '',
    destino: p.destino,
    data: p.data_passeio,
    hora: p.horario_saida,
    preco: Number(p.preco),
    vagasTotal: p.total_vagas,
    vagasVendidas: 0,
    valorVendido: 0,
    descricao: p.descricao || '',
    incluidos: {},
    foto: p.foto || '',
    pontosEmbarque: [],
    passageiros: [],
  }))
);
  }

  carregarPasseios();
  }, [tela]);

  // Qual passeio está sendo visualizado na tela "Gerenciar"
  const [passeioSelecionadoId, setPasseioSelecionadoId] = useState(null);

  // Qual assento está selecionado na tela "Assentos"
  const [assentoSelecionado, setAssentoSelecionado] = useState(null);

  // Texto digitado na busca da tela "Passageiros"
  const [buscaPassageiro, setBuscaPassageiro] = useState('');

  // Estado da tela "Embarque": 'scanning' (câmera) | 'sucesso' | 'erro'
  const [embarqueEstado, setEmbarqueEstado] = useState('scanning');
  const [passageiroEmbarque, setPassageiroEmbarque] = useState(null);
  const [codigoDigitado, setCodigoDigitado] = useState('');

  // Dados sendo editados na tela "Editar" (só os campos que podem mudar)
  const [edicao, setEdicao] = useState(null);
  const [novoPonto, setNovoPonto] = useState('');

  // Dados do formulário "novo passeio", enquanto o vendedor está preenchendo
  const [novoPasseio, setNovoPasseio] = useState({
    nome: '', origem: '', destino: '', data: '', hora: '', preco: '', vagasTotal: '', descricao: '', foto: '',fotoArquivo: '',
  });

  const [incluidos, setIncluidos] = useState({
    transporte: true, guia: true, alimentacao: false, outros: false,
  });

 function atualizarCampo(campo, valor) {
  setNovoPasseio((prev) => ({
    ...prev,
    [campo]: valor,
  }));
}
  function alternarIncluido(chave) {
    setIncluidos({ ...incluidos, [chave]: !incluidos[chave] });
  }

  // Simula a leitura do QR Code de um passageiro (até termos câmera de verdade)
  function simularLeitura(passageiro) {
    if (passageiro.embarcado) {
      setPassageiroEmbarque(passageiro);
      setEmbarqueEstado('erro');
      return;
    }
    const hora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    setPasseios(passeios.map((ps) =>
      ps.id === passeioGerenciado.id
        ? { ...ps, passageiros: ps.passageiros.map((p) => p.assento === passageiro.assento ? { ...p, embarcado: true, horaEmbarque: hora } : p) }
        : ps
    ));
    setPassageiroEmbarque({ ...passageiro, embarcado: true, horaEmbarque: hora });
    setEmbarqueEstado('sucesso');
  }

  // Confirma o embarque a partir do código que o organizador digitou/colou na mão
  function verificarPorCodigo() {
    const codigo = codigoDigitado.trim().toUpperCase();
    if (codigo === '') return;
    const pagos = (passeioGerenciado.passageiros || []).filter((p) => p.pago);
    const encontrado = pagos.find((p) => (p.codigo || '').toUpperCase() === codigo);
    if (!encontrado) {
      window.alert('Código não encontrado. Confira com o passageiro e tente de novo.');
      return;
    }
    simularLeitura(encontrado);
    setCodigoDigitado('');
  }

  // Lê o arquivo de imagem escolhido e transforma em algo que o navegador consegue exibir
function handleFoto(e) {
  const arquivo = e.target.files[0];

  console.log('Arquivo selecionado:', arquivo);

  if (!arquivo) return;

  atualizarCampo('fotoArquivo', arquivo);

  const url = URL.createObjectURL(arquivo);
  atualizarCampo('foto', url);
}

  async function salvarPasseio(e) {
  e.preventDefault();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: usuario, error: erroUsuario } = await supabase
  .from('usuarios')
  .select('id')
  .eq('auth_id', user.id)
  .single();

if (erroUsuario || !usuario) {
  console.error('Erro ao buscar usuário:', erroUsuario);
  alert('Perfil do organizador não encontrado.');
  return;
}

  if (!user) {
    alert('Você precisa estar logado.');
    return;
  }

  let fotoUrl = '';

  console.log('Arquivo selecionado:', novoPasseio.fotoArquivo);

  if (!novoPasseio.fotoArquivo) {
  console.log('ERRO: fotoArquivo está vazio antes do upload');
  return;
}

console.log('OK: fotoArquivo chegou no salvarPasseio');

if (novoPasseio.fotoArquivo) { 
  const nomeArquivo = `${Date.now()}-${novoPasseio.fotoArquivo.name}`;
  
  const { error: erroUpload } = await supabase.storage
    .from('passeios')
    .upload(nomeArquivo, novoPasseio.fotoArquivo);

  if (erroUpload) {
    console.error('Erro ao enviar imagem:', erroUpload);
    alert('Erro ao enviar a imagem.');
    return;
  }

  const { data: urlData } = supabase.storage
    .from('passeios')
    .getPublicUrl(nomeArquivo);

  fotoUrl = urlData.publicUrl;
}

  const { data, error } = await supabase
    .from('passeios')
    .insert({
      organizador_id: usuario.id,
      nome: novoPasseio.nome,
      destino: novoPasseio.destino,
      data_passeio: novoPasseio.data.includes('/')
  ? novoPasseio.data.split('/').reverse().join('-')
  : novoPasseio.data,
      horario_saida: novoPasseio.hora,
      preco: Number(novoPasseio.preco),
      total_vagas: Number(novoPasseio.vagasTotal) || 0,
      descricao: novoPasseio.descricao,
      foto: fotoUrl,
    })
    .select()
    .single();

  if (error) {
    console.error('Erro ao salvar passeio:', error);
    alert('Erro ao salvar o passeio.');
    return;
  }

  console.log('Passeio salvo no Supabase:', data);

  const novo = {
    id: data.id,
    nome: data.nome,
    origem: novoPasseio.origem,
    destino: data.destino,
    data: data.data_passeio,
    hora: data.horario_saida,
    preco: data.preco,
    vagasTotal: data.total_vagas,
    vagasVendidas: 0,
    valorVendido: 0,
    descricao: data.descricao,
    incluidos: { ...incluidos },
    foto: novoPasseio.foto,
    pontosEmbarque: [],
    passageiros: [],
  };

  setPasseios([novo, ...passeios]);

  setNovoPasseio({
    nome: '',
    origem: '',
    destino: '',
    data: '',
    hora: '',
    preco: '',
    vagasTotal: '',
    descricao: '',
    foto: '',
    fotoArquivo: ''
  });

  setTela('painel');

  const proximoPasseio = passeios[0];
const passeioGerenciado = passeios.find(
  (p) => p.id === passeioSelecionadoId
);
}

const proximoPasseio = passeios[0];
const passeioGerenciado = passeios.find(
  (p) => p.id === passeioSelecionadoId
);

  function abrirGerenciar(id) {
    setPasseioSelecionadoId(id);
    setTela('gerenciar');
  }

  function abrirEditar(id) {
    const p = passeios.find((ps) => ps.id === id);
    if (!p) return;
    setEdicao({
      data: p.data,
      hora: p.hora,
      preco: p.preco,
      vagasTotal: p.vagasTotal,
      pontosEmbarque: p.pontosEmbarque ? [...p.pontosEmbarque] : [],
    });
    setPasseioSelecionadoId(id);
    setNovoPonto('');
    setTela('editar');
  }

  function atualizarEdicao(campo, valor) {
    setEdicao({ ...edicao, [campo]: valor });
  }

  function adicionarPonto() {
    if (novoPonto.trim() === '') return;
    setEdicao({ ...edicao, pontosEmbarque: [...edicao.pontosEmbarque, novoPonto.trim()] });
    setNovoPonto('');
  }

  function removerPonto(indice) {
    setEdicao({ ...edicao, pontosEmbarque: edicao.pontosEmbarque.filter((_, i) => i !== indice) });
  }

  function salvarEdicao(e) {
    e.preventDefault();
    setPasseios(passeios.map((p) =>
      p.id === passeioSelecionadoId
        ? { ...p, data: edicao.data, hora: edicao.hora, preco: edicao.preco, vagasTotal: Number(edicao.vagasTotal) || 0, pontosEmbarque: [...edicao.pontosEmbarque] }
        : p
    ));
    setTela('gerenciar');
  }

  function cancelarPasseio() {
    if (!window.confirm('Tem certeza que quer cancelar este passeio? Essa ação não pode ser desfeita.')) return;
    setPasseios(passeios.filter((p) => p.id !== passeioSelecionadoId));
    setTela('painel');
  }

  const linkPublico = passeioGerenciado ? `${window.location.origin}/passeio/${passeioGerenciado.id}` : '';

  return (
    <>
      {tela === 'login' && (
        <div className="screen">
          <div className="brand">
            <div className="brand-mark">PASSEIO<span className="plus">+</span></div>
            <div className="brand-sub">Sua conta</div>
          </div>

          <h1>Bem-vindo <em>de volta.</em></h1>
          <p className="lede">Entre com seu e-mail e senha para ver suas reservas, embarques e passeios confirmados.</p>

          <form onSubmit={(e) => e.preventDefault()}>
            <div className="field">
              <label htmlFor="email">E-mail</label>
              <div className="input-wrap">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#123c42" strokeWidth="2">
                  <path d="M3 6.5A2.5 2.5 0 0 1 5.5 4h13A2.5 2.5 0 0 1 21 6.5v11A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5v-11Z" />
                  <path d="m4 6.5 8 6 8-6" />
                </svg>
               <input
                     id="email"
                     type="email"
                     placeholder="seu@email.com"
                     autoComplete="email"
                     value={email}
                    onChange={(e) => setEmail(e.target.value)}
                   />         
              </div>
            </div>
            <div className="field">
              <label htmlFor="senha">Senha</label>
              <div className="input-wrap">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#123c42" strokeWidth="2">
                  <rect x="4" y="10.5" width="16" height="9.5" rx="2" />
                  <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
                </svg>
                <input
  id="senha"
  type="password"
  placeholder="••••••••"
  autoComplete="current-password"
  value={senha}
  onChange={(e) => setSenha(e.target.value)}
/>
              </div>
            </div>

            <div className="divider"></div>

            
            <a className="forgot" href="#">Esqueci minha senha</a>
          </form>
          <button
  className="entrar"
  type="button"
  onClick={entrar}
  disabled={carregandoLogin}
>
  {carregandoLogin ? 'Entrando...' : 'Entrar'} <span>→</span>
</button>

{erroLogin && (
  <p style={{ color: 'red', marginTop: '10px' }}>
    {erroLogin}
  </p>
)}

          <p className="footnote">Conexão segura <span className="dot">·</span> Dados protegidos</p>
        </div>
      )}

      {tela === 'painel' && (
        <>
          <div className="painel-screen">
            <div className="topbar">
              <div className="greeting">Olá, <em>João</em> </div>
              <div className="avatar">JS</div>
            </div>

            {passeios.length === 0 ? (
              <div className="empty-note">
                Você ainda não criou nenhum passeio.<br />Toque em "+ Novo passeio" para começar.
              </div>
            ) : (
              <>
                <p className="section-label">Próximo passeio</p>

                <div className="trip-card">
                  <div
                    className="trip-cover"
                    style={proximoPasseio.foto ? {
                      backgroundImage: `linear-gradient(0deg, rgba(8,38,42,0.75) 0%, rgba(8,38,42,0) 55%), url(${proximoPasseio.foto})`
                    } : {}}
                  >
                    <span className="trip-status">Confirmado</span>
                  </div>

                  <div className="trip-body">
                    <div className="route">
                      <div>
                        <div className="city">{proximoPasseio.origem}</div>
                        <div className="sub">Embarque</div>
                      </div>
                      <div className="arrow"><span className="line"></span>→<span className="line"></span></div>
                      <div style={{ textAlign: 'right' }}>
                        <div className="city">{proximoPasseio.destino}</div>
                        <div className="sub">Destino</div>
                      </div>
                    </div>

                    <div className="stats">
                      <div className="stat">
                        <div className="num">{proximoPasseio.vagasVendidas} / {proximoPasseio.vagasTotal}</div>
                        <div className="label">Passageiros</div>
                        <div className="progress">
                          <div style={{ width: `${(proximoPasseio.vagasVendidas / proximoPasseio.vagasTotal) * 100 || 0}%` }}></div>
                        </div>
                      </div>
                      <div className="stat">
                        <div className="num">R$ {proximoPasseio.valorVendido.toLocaleString('pt-BR')}</div>
                        <div className="label">Vendidos</div>
                      </div>
                    </div>

                    <button className="btn-gerenciar" onClick={() => abrirGerenciar(proximoPasseio.id)}>
                      Gerenciar <span>→</span>
                    </button>
                  </div>
                </div>

                <div className="list-head">
                  <h2>Meus passeios</h2>
                  <span className="count-pill">{passeios.length} ativos</span>
                </div>

                {passeios.map((p) => (
                  <div className="passeio-item" key={p.id} onClick={() => abrirGerenciar(p.id)} style={{ cursor: 'pointer' }}>
                    <div
                      className="passeio-thumb"
                      style={p.foto ? { backgroundImage: `url(${p.foto})`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}}
                    >
                      {!p.foto && p.icone}
                    </div>
                    <div className="passeio-info">
                      <div className="name">{p.origem} → {p.destino}</div>
                      <div className="meta">{p.data} · {p.vagasVendidas}/{p.vagasTotal} vendidos</div>
                    </div>
                    <div className="passeio-chevron">›</div>
                  </div>
                ))}
              </>
            )}
          </div>

          <div className="fab">
            <div className="fab-inner">
              <button className="btn-novo" onClick={() => setTela('novo')}>+ Novo passeio</button>
            </div>
          </div>
        </>
      )}

      {tela === 'novo' && (
        <form className="criar-screen" onSubmit={salvarPasseio}>
          <div className="topbar">
            <a className="back" href="#" onClick={(e) => { e.preventDefault(); setTela('painel'); }}>‹ Voltar</a>
            <div className="brand-mark">PASSEIO<span className="plus">+</span></div>
          </div>

          <div className="content">
            <h1>Criar novo <em>passeio.</em></h1>
            <p className="lede">Crie uma excursão para começar a receber reservas.</p>

            <div className="field">
              <label>Imagem do passeio</label>
              <label htmlFor="foto" className="photo-drop">
                {novoPasseio.foto ? (
                  <img src={novoPasseio.foto} alt="Prévia do passeio" />
                ) : (
                  <>
                    <div className="icon">+</div>
                    <div className="txt">Adicionar foto</div>
                  </>
                )}
              </label>
              <input id="foto" type="file" accept="image/*" onChange={handleFoto} hidden />
            </div>

            <div className="field">
              <label htmlFor="nome">Nome do passeio</label>
              <div className="input-wrap">
                <input id="nome" type="text" placeholder="Ex: Maceió, enfim." value={novoPasseio.nome} onChange={(e) => atualizarCampo('nome', e.target.value)} />
              </div>
            </div>

            <div className="row-2">
              <div className="field">
                <label htmlFor="origem">Origem</label>
                <div className="input-wrap">
                  <input id="origem" type="text" placeholder="Ex: Salvador" value={novoPasseio.origem} onChange={(e) => atualizarCampo('origem', e.target.value)} required />
                </div>
              </div>
              <div className="field">
                <label htmlFor="destino">Destino</label>
                <div className="input-wrap">
                  <input id="destino" type="text" placeholder="Ex: Maceió" value={novoPasseio.destino} onChange={(e) => atualizarCampo('destino', e.target.value)} required />
                </div>
              </div>
            </div>

            <div className="row-2">
              <div className="field">
                <label htmlFor="data">Data</label>
                <div className="input-wrap">
                  <span className="ic"></span>
                  <input id="data" type="text" placeholder="Ex: 15/09/2026" value={novoPasseio.data} onChange={(e) => atualizarCampo('data', e.target.value)} required />
                </div>
              </div>
              <div className="field">
                <label htmlFor="hora">Horário de saída</label>
                <div className="input-wrap">
                  <span className="ic"></span>
                  <input id="hora" type="text" placeholder="Ex: 04:30" value={novoPasseio.hora} onChange={(e) => atualizarCampo('hora', e.target.value)} />
                </div>
              </div>
            </div>

            <div className="row-2">
              <div className="field">
                <label htmlFor="preco">Preço por pessoa</label>
                <div className="input-wrap">
                  <input id="preco" type="text" placeholder="Ex: R$ 180,00" value={novoPasseio.preco} onChange={(e) => atualizarCampo('preco', e.target.value)} />
                </div>
              </div>
              <div className="field">
                <label htmlFor="vagas">Quantidade de vagas</label>
                <div className="input-wrap">
                  <input id="vagas" type="number" placeholder="Ex: 46" value={novoPasseio.vagasTotal} onChange={(e) => atualizarCampo('vagasTotal', e.target.value)} required />
                </div>
              </div>
            </div>

            <div className="field">
              <label>Pontos de embarque</label>
              <div className="add-point"><span className="plus">+</span> Adicionar ponto</div>
            </div>

            <div className="field">
              <label htmlFor="desc">Descrição</label>
              <div className="input-wrap">
                <textarea id="desc" className="desc" placeholder="Conte como será o passeio..." value={novoPasseio.descricao} onChange={(e) => atualizarCampo('descricao', e.target.value)}></textarea>
              </div>
            </div>

            <div className="field">
              <label>O que está incluso?</label>
              <div className="checklist">
                <div className="check-item" onClick={() => alternarIncluido('transporte')}>
                  <div className={`check-box ${incluidos.transporte ? 'on' : 'off'}`}>{incluidos.transporte ? '✓' : ''}</div>
                  <span className="label-txt">Transporte</span>
                </div>
                <div className="check-item" onClick={() => alternarIncluido('guia')}>
                  <div className={`check-box ${incluidos.guia ? 'on' : 'off'}`}>{incluidos.guia ? '✓' : ''}</div>
                  <span className="label-txt">Guia</span>
                </div>
                <div className="check-item" onClick={() => alternarIncluido('alimentacao')}>
                  <div className={`check-box ${incluidos.alimentacao ? 'on' : 'off'}`}>{incluidos.alimentacao ? '✓' : ''}</div>
                  <span className="label-txt">Alimentação</span>
                </div>
                <div className="check-item" onClick={() => alternarIncluido('outros')}>
                  <div className={`check-box ${incluidos.outros ? 'on' : 'off'}`}>{incluidos.outros ? '✓' : ''}</div>
                  <span className="label-txt">Outros</span>
                </div>
              </div>
            </div>
          </div>

          <div className="fab">
            <div className="fab-inner">
              <button className="btn-publicar" type="submit">Publicar passeio</button>
            </div>
          </div>
        </form>
      )}

      {tela === 'gerenciar' && passeioGerenciado && (
        <div className="gerenciar-screen">
          <div className="topbar">
            <a className="back" href="#" onClick={(e) => { e.preventDefault(); setTela('painel'); }}>‹ Voltar</a>
            <div className="brand-mark">PASSEIO<span className="plus">+</span></div>
          </div>

          <div className="content">
            <p className="eyebrow">Gerenciar passeio</p>
            <h1>{passeioGerenciado.origem} <em>→</em> {passeioGerenciado.destino}</h1>

            <div className="summary-card">
              <div className="route">
                <div>
                  <div className="city">{passeioGerenciado.origem}</div>
                  <div className="sub">Embarque</div>
                </div>
                <div className="arrow"><span className="line"></span>→<span className="line"></span></div>
                <div style={{ textAlign: 'right' }}>
                  <div className="city">{passeioGerenciado.destino}</div>
                  <div className="sub">Destino</div>
                </div>
              </div>
              <div className="meta-row">
                <div className="meta-chip"><span className="ic"></span> {passeioGerenciado.data}</div>
                <div className="meta-chip vagas"><span className="ic"></span> {passeioGerenciado.vagasVendidas} / {passeioGerenciado.vagasTotal} vagas</div>
              </div>
            </div>

            <p className="section-label">Ações</p>
            <div className="actions">
              <a className="action-row primary" href="#" onClick={(e) => { e.preventDefault(); abrirEditar(passeioGerenciado.id); }}>
                <div className="action-icon">✏️</div>
                <div className="action-text">
                  <div className="title">Editar</div>
                  <div className="sub">Atualize dados do passeio</div>
                </div>
                <span className="chevron">›</span>
              </a>

              <a className="action-row" href="#" onClick={(e) => { e.preventDefault(); setBuscaPassageiro(''); setTela('passageiros'); }}>
                <div className="action-icon">👥</div>
                <div className="action-text">
                  <div className="title">Passageiros</div>
                  <div className="sub">{passeioGerenciado.vagasVendidas} confirmados</div>
                </div>
                <span className="chevron">›</span>
              </a>

              <a className="action-row" href="#" onClick={(e) => { e.preventDefault(); setAssentoSelecionado(null); setTela('assentos'); }}>
                <div className="action-icon">💺</div>
                <div className="action-text">
                  <div className="title">Assentos</div>
                  <div className="sub">Ver mapa do ônibus</div>
                </div>
                <span className="chevron">›</span>
              </a>

              <a className="action-row" href="#" onClick={(e) => { e.preventDefault(); setTela('financeiro'); }}>
                <div className="action-icon">💰</div>
                <div className="action-text">
                  <div className="title">Financeiro</div>
                  <div className="sub">R$ {passeioGerenciado.valorVendido.toLocaleString('pt-BR')} vendidos</div>
                </div>
                <span className="chevron">›</span>
              </a>

              <a className="action-row" href="#" onClick={(e) => { e.preventDefault(); setEmbarqueEstado('scanning'); setPassageiroEmbarque(null); setTela('embarque'); }}>
                <div className="action-icon">📍</div>
                <div className="action-text">
                  <div className="title">Embarque</div>
                  <div className="sub">Pontos de saída</div>
                </div>
                <span className="chevron">›</span>
              </a>
            </div>

            <p className="section-label">Link para divulgação</p>
            <div className="actions">
              <a className="action-row primary" href={linkPublico} target="_blank" rel="noreferrer">
                <div className="action-icon">🔗</div>
                <div className="action-text">
                  <div className="title">Página pública do passeio</div>
                  <div className="sub">Abre em nova aba — é o link que o cliente vê</div>
                </div>
                <span className="chevron">↗</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {tela === 'editar' && passeioGerenciado && edicao && (
        <form className="editar-screen" onSubmit={salvarEdicao}>
          <div className="topbar">
            <a className="back" href="#" onClick={(e) => { e.preventDefault(); setTela('gerenciar'); }}>‹ Voltar</a>
            <div className="brand-mark">PASSEIO<span className="plus">+</span></div>
          </div>

          <div className="content">
            <div className="status-row">
              <p className="eyebrow" style={{ margin: 0 }}>Editar passeio</p>
              <span className="edit-badge"> {passeioGerenciado.vagasVendidas} já reservados</span>
            </div>
            <h1>{passeioGerenciado.origem} <em>→</em> {passeioGerenciado.destino}</h1>
            <p className="lede">Alterações feitas aqui são aplicadas imediatamente — inclusive para quem já reservou.</p>

            <div className="field">
              <label>Imagem do passeio </label>
              <div
                className="photo-drop"
                style={passeioGerenciado.foto ? { backgroundImage: `url(${passeioGerenciado.foto})`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}}
              >
                <span className="locked-tag">Não editável aqui</span>
              </div>
            </div>

            <div className="field">
              <label>Nome do passeio </label>
              <div className="input-wrap locked">
                <input type="text" value={passeioGerenciado.nome || '—'} readOnly />
              </div>
            </div>

            <div className="row-2">
              <div className="field">
                <label>Origem </label>
                <div className="input-wrap locked">
                  <input type="text" value={passeioGerenciado.origem} readOnly />
                </div>
              </div>
              <div className="field">
                <label>Destino </label>
                <div className="input-wrap locked">
                  <input type="text" value={passeioGerenciado.destino} readOnly />
                </div>
              </div>
            </div>

            <div className="row-2">
              <div className="field">
                <label htmlFor="edata">Data</label>
                <div className="input-wrap">
                  <span className="ic"></span>
                  <input id="edata" type="text" value={edicao.data} onChange={(e) => atualizarEdicao('data', e.target.value)} required />
                </div>
              </div>
              <div className="field">
                <label htmlFor="ehora">Horário de saída</label>
                <div className="input-wrap">
                  <span className="ic"></span>
                  <input id="ehora" type="text" value={edicao.hora} onChange={(e) => atualizarEdicao('hora', e.target.value)} />
                </div>
              </div>
            </div>

            <div className="row-2">
              <div className="field">
                <label htmlFor="epreco">Preço por pessoa</label>
                <div className="input-wrap">
                  <input id="epreco" type="text" value={edicao.preco} onChange={(e) => atualizarEdicao('preco', e.target.value)} />
                </div>
              </div>
              <div className="field">
                <label htmlFor="evagas">Quantidade de vagas</label>
                <div className="input-wrap">
                  <input
                    id="evagas"
                    type="number"
                    value={edicao.vagasTotal}
                    onChange={(e) => atualizarEdicao('vagasTotal', e.target.value)}
                    min={passeioGerenciado.vagasVendidas}
                    required
                  />
                </div>
              </div>
            </div>

            <div className="field">
              <label>Pontos de embarque</label>
              {edicao.pontosEmbarque.length === 0 && (
                <p className="sem-pontos">Nenhum ponto adicionado ainda.</p>
              )}
              {edicao.pontosEmbarque.map((ponto, i) => (
                <div className="add-point" key={i}>
                  <span className="pin"> {ponto}</span>
                  <span className="remove" onClick={() => removerPonto(i)}>✕</span>
                </div>
              ))}
              <div className="add-point-form">
                <input
                  type="text"
                  placeholder="Ex: Praça da Sé"
                  value={novoPonto}
                  onChange={(e) => setNovoPonto(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); adicionarPonto(); } }}
                />
                <button type="button" className="add-more" onClick={adicionarPonto}>
                  <span className="plus">+</span> Adicionar ponto
                </button>
              </div>
            </div>

            <div className="field">
              <label>Descrição </label>
              <div className="input-wrap locked">
                <textarea className="desc" value={passeioGerenciado.descricao || '—'} readOnly></textarea>
              </div>
            </div>

            <div className="field">
              <label>O que está incluso? </label>
              <div className="checklist locked">
                {['transporte', 'guia', 'alimentacao', 'outros'].map((chave) => (
                  <div className="check-item" key={chave}>
                    <div className={`check-box ${passeioGerenciado.incluidos?.[chave] ? 'on' : 'off'}`}>
                      {passeioGerenciado.incluidos?.[chave] ? '✓' : ''}
                    </div>
                    <span className="label-txt">{chave === 'alimentacao' ? 'Alimentação' : chave.charAt(0).toUpperCase() + chave.slice(1)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="danger-zone">
              <button type="button" className="btn-cancel" onClick={cancelarPasseio}>🗑 Cancelar este passeio</button>
            </div>
          </div>

          <div className="fab">
            <div className="fab-inner">
              <button type="button" className="btn-descartar" onClick={() => setTela('gerenciar')}>Descartar</button>
              <button type="submit" className="btn-salvar">Salvar alterações</button>
            </div>
          </div>
        </form>
      )}

      {tela === 'assentos' && passeioGerenciado && (() => {
        const assentos = gerarAssentos(passeioGerenciado.vagasTotal);
        const linhas = agruparEmFileiras(assentos);
        const ocupados = new Set((passeioGerenciado.passageiros || []).map((p) => p.assento));
        const assentoInfo = assentos.find((a) => a.numero === assentoSelecionado);
        const passageiroDoAssento = (passeioGerenciado.passageiros || []).find((p) => p.assento === assentoSelecionado);

        return (
          <div className="assentos-screen">
            <div className="topbar">
              <a className="back" href="#" onClick={(e) => { e.preventDefault(); setTela('gerenciar'); }}>‹ Voltar</a>
              <div className="brand-mark">PASSEIO<span className="plus">+</span></div>
            </div>

            <div className="content">
              <p className="eyebrow">Mapa de assentos</p>
              <h1>Quem vai <em>onde.</em></h1>
              <p className="route-sub">{passeioGerenciado.origem} → {passeioGerenciado.destino} · {passeioGerenciado.data}</p>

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
                      const classe = assento.numero === assentoSelecionado ? 'selected' : ocupado ? 'occupied' : 'available';
                      return (
                        <div key={assento.numero} className={`seat ${classe}`} onClick={() => setAssentoSelecionado(assento.numero)}>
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

              <p className="detail-label">Assento selecionado</p>
              <div className="sheet">
                {assentoInfo ? (
                  <>
                    <div className="sheet-top">
                      <div className="seat-badge">
                        <div className="chair-mini"><CadeiraIcon /></div>
                        <span className="txt">Assento {String(assentoInfo.numero).padStart(2, '0')}</span>
                      </div>
                      <span className={`status-pill ${passageiroDoAssento ? '' : 'livre'}`}>{passageiroDoAssento ? 'Ocupado' : 'Disponível'}</span>
                    </div>
                    <p className="passenger-name">{passageiroDoAssento ? passageiroDoAssento.nome : 'Ainda sem passageiro'}</p>
                    <div className="info-list">
                      <div className="info-row"><span className="k">Status</span><span className="v">{passageiroDoAssento ? 'Pago' : 'Vaga livre'}</span></div>
                      {passageiroDoAssento && (
                        <div className="info-row"><span className="k">Embarcado</span><span className="v">{passageiroDoAssento.embarcado ? 'Sim' : 'Não'}</span></div>
                      )}
                    </div>
                  </>
                ) : (
                  <p className="empty-hint">Toque em um assento para ver os detalhes.</p>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {tela === 'passageiros' && passeioGerenciado && (() => {
        const todos = passeioGerenciado.passageiros || [];
        const pagos = todos.filter((p) => p.pago);
        const embarcados = todos.filter((p) => p.embarcado);
        const pendentes = todos.filter((p) => !p.pago);

        const termo = buscaPassageiro.trim().toLowerCase();
        const listaVisivel = pagos.filter((p) =>
          termo === '' || p.nome.toLowerCase().includes(termo) || String(p.assento).includes(termo)
        );

        const cores = ['#0f5560,#1a7b82', '#e8622f,#c94f24', '#7fd8c9,#1a7b82', '#f2a63d,#e8622f', '#1a7b82,#0f5560'];

        return (
          <div className="passageiros-screen">
            <div className="topbar">
              <a className="back" href="#" onClick={(e) => { e.preventDefault(); setTela('gerenciar'); }}>‹ Voltar</a>
              <div className="brand-mark">PASSEIO<span className="plus">+</span></div>
            </div>

            <div className="content">
              <p className="eyebrow">Lista completa</p>
              <h1>Passageiros <em>({pagos.length})</em></h1>
              <p className="route-sub">{passeioGerenciado.origem} → {passeioGerenciado.destino} · {passeioGerenciado.data}</p>

              <div className="search-wrap">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#123c42" strokeWidth="2">
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
                <input
                  type="text"
                  placeholder="Buscar por nome ou assento"
                  value={buscaPassageiro}
                  onChange={(e) => setBuscaPassageiro(e.target.value)}
                />
              </div>

              <div className="summary">
                <div className="chip"><div className="num">{pagos.length}</div><div className="label">Pagos</div></div>
                <div className="chip"><div className="num">{embarcados.length}</div><div className="label">Embarcados</div></div>
                <div className="chip"><div className="num">{pendentes.length}</div><div className="label">Pendentes</div></div>
              </div>

              {listaVisivel.length === 0 ? (
                <div className="empty-note">
                  {todos.length === 0
                    ? 'Nenhum passageiro pagou ainda. A lista aparece conforme as reservas forem confirmadas.'
                    : 'Nenhum passageiro pago encontrado com essa busca.'}
                </div>
              ) : (
                <div className="list">
                  {listaVisivel.map((p, i) => {
                    const iniciais = p.nome.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase();
                    return (
                      <div className="p-card" key={i}>
                        <div className="avatar" style={{ background: `linear-gradient(135deg, ${cores[i % cores.length]})` }}>
                          {iniciais}
                        </div>
                        <div className="p-body">
                          <div className="p-top">
                            <span className="p-name">{p.nome}</span>
                            <span className="seat-chip">Assento {String(p.assento).padStart(2, '0')}</span>
                          </div>
                          <div className="tags">
                            <span className="tag paid">✓ Pago</span>
                            <span className={`tag ${p.embarcado ? 'boarded' : 'notboarded'}`}>
                              {p.embarcado ? '✓ Embarcado(a)' : 'Não embarcou'}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {tela === 'embarque' && passeioGerenciado && (() => {
        const pagos = (passeioGerenciado.passageiros || []).filter((p) => p.pago);

        return (
          <div className="embarque-screen">
            {embarqueEstado === 'scanning' && (
              <div className="cam">
                <div className="cam-topbar">
                  <div className="cam-close" onClick={() => setTela('gerenciar')}>✕</div>
                  <div className="cam-title">PASSEIO<span style={{ color: 'var(--orange)' }}>+</span></div>
                  <div className="cam-spacer"></div>
                </div>
                <div className="cam-body">
                  <div className="viewfinder">
                    <div className="corner tl"></div>
                    <div className="corner tr"></div>
                    <div className="corner bl"></div>
                    <div className="corner br"></div>
                    <div className="scan-line"></div>
                  </div>
                  <div className="cam-hint">
                    <div className="h1">Escanear ingresso</div>
                    <div className="h2">Aponte a câmera para o QR Code do passageiro</div>
                  </div>
                  <div className="torch-btn">🔦 Lanterna</div>

                  <div className="test-panel">
                    <p className="test-label">Modo teste · simular leitura</p>
                    {pagos.length === 0 ? (
                      <p className="test-empty">Nenhum passageiro pago neste passeio ainda.</p>
                    ) : (
                      pagos.map((p) => (
                        <button key={p.assento} className="test-btn" onClick={() => simularLeitura(p)}>
                          {p.nome} — Assento {String(p.assento).padStart(2, '0')} {p.embarcado ? '(já usado)' : ''}
                        </button>
                      ))
                    )}
                  </div>

                  <div className="codigo-manual">
                    <p className="test-label">Confirmar por código</p>
                    <input
                      type="text"
                      placeholder="Cole ou digite o código do ingresso"
                      value={codigoDigitado}
                      onChange={(e) => setCodigoDigitado(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') verificarPorCodigo(); }}
                    />
                    <button className="btn-verificar" onClick={verificarPorCodigo}>Verificar embarque</button>
                  </div>
                </div>
                <div className="cam-footer">{passeioGerenciado.origem} → {passeioGerenciado.destino} · {passeioGerenciado.data}</div>
              </div>
            )}

            {embarqueEstado === 'sucesso' && passageiroEmbarque && (
              <div className="result">
                <div className="sheet">
                  <div className="sheet-handle"></div>
                  <div className="result-icon ok">✓</div>
                  <div className="result-title ok">Embarque confirmado</div>
                  <p className="result-sub">O passageiro foi registrado com sucesso.</p>

                  <div className="ticket-card">
                    <div className="ticket-name">{passageiroEmbarque.nome}</div>
                    <div className="ticket-row"><span className="k">Poltrona</span><span className="v">{String(passageiroEmbarque.assento).padStart(2, '0')}</span></div>
                    <div className="ticket-row"><span className="k">Horário</span><span className="v">{passageiroEmbarque.horaEmbarque}</span></div>
                  </div>

                  <button className="btn-ok ok" onClick={() => setEmbarqueEstado('scanning')}>OK</button>
                </div>
              </div>
            )}

            {embarqueEstado === 'erro' && passageiroEmbarque && (
              <div className="result">
                <div className="sheet">
                  <div className="sheet-handle"></div>
                  <div className="result-icon err">✕</div>
                  <div className="result-title err">QR Code inválido</div>
                  <p className="result-sub">Este ingresso já foi utilizado.</p>

                  <div className="ticket-card">
                    <div className="ticket-name">{passageiroEmbarque.nome}</div>
                    <div className="ticket-row"><span className="k">Embarque registrado</span><span className="v">{passageiroEmbarque.horaEmbarque}</span></div>
                    <div className="ticket-row"><span className="k">Poltrona</span><span className="v">{String(passageiroEmbarque.assento).padStart(2, '0')}</span></div>
                  </div>

                  <button className="btn-ok err" onClick={() => setEmbarqueEstado('scanning')}>Fechar</button>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {tela === 'financeiro' && passeioGerenciado && (() => {
        const passageiros = passeioGerenciado.passageiros || [];
        const precoUnit = parsePreco(passeioGerenciado.preco);
        const pagos = passageiros.filter((p) => p.pago);
        const pendentes = passageiros.filter((p) => !p.pago);
        const recebido = pagos.length * precoUnit;
        const pendenteValor = pendentes.length * precoUnit;
        const totalReceita = recebido + pendenteValor;
        const percentRecebido = totalReceita > 0 ? (recebido / totalReceita) * 100 : 0;

        return (
          <div className="financeiro-screen">
            <div className="topbar">
              <a className="back" href="#" onClick={(e) => { e.preventDefault(); setTela('gerenciar'); }}>‹ Voltar</a>
              <div className="brand-mark">PASSEIO<span className="plus">+</span></div>
            </div>

            <div className="content">
              <p className="eyebrow">Financeiro</p>
              <h1>Como está a <em>grana.</em></h1>
              <p className="route-sub">{passeioGerenciado.origem} → {passeioGerenciado.destino} · {passeioGerenciado.data}</p>

              {passageiros.length === 0 ? (
                <div className="empty-note">
                  Nenhuma venda registrada ainda. Os valores aparecem aqui conforme os passageiros forem reservando e pagando.
                </div>
              ) : (
                <>
                  <div className="revenue-card">
                    <div className="revenue-label">Receita total</div>
                    <div className="revenue-amount"><span className="cur">R$</span>{totalReceita.toLocaleString('pt-BR')}</div>

                    <div className="revenue-stats">
                      <div className="rstat">
                        <div className="num">{passageiros.length}</div>
                        <div className="label">Vendas</div>
                      </div>
                      <div className="rstat pending">
                        <div className="num">{pendentes.length}</div>
                        <div className="label">Pagamentos pendentes</div>
                      </div>
                    </div>
                  </div>

                  <p className="section-label">Recebido vs. pendente</p>
                  <div className="breakdown-card">
                    <div className="progress-track"><div className="progress-fill" style={{ width: `${percentRecebido}%` }}></div></div>

                    <div className="breakdown-row">
                      <div className="breakdown-left"><span className="dot recv"></span><span className="txt">Recebido</span></div>
                      <div className="breakdown-right">R$ {recebido.toLocaleString('pt-BR')}</div>
                    </div>
                    <div className="breakdown-row">
                      <div className="breakdown-left"><span className="dot pend"></span><span className="txt">Pendente</span></div>
                      <div className="breakdown-right pend">R$ {pendenteValor.toLocaleString('pt-BR')}</div>
                    </div>
                  </div>

                  <button className="btn-export" onClick={(e) => e.preventDefault()}>⬇ Exportar relatório</button>
                </>
              )}
            </div>
          </div>
        );
      })()}
    </>
  );
}

export default OrganizadorApp;
