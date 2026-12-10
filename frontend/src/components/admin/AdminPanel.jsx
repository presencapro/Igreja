import { useState, useContext } from "react";
import {
  Settings,
  Phone,
  Calendar,
  Users,
  Link as LinkIcon,
  Megaphone,
  Save,
  RotateCcw,
  LogOut,
  Lock,
  Plus,
  Trash2,
  HandCoins,
  Images,
  Upload,
  Star,
  Film,
  Download,
} from "lucide-react";
import { AlbunsContext, resolveAlbumPhotoUrl } from "../../context/AlbunsContext";
import { compressImageFile } from "../../utils/compressImage";

export default function AdminPanel({
  isAuthenticated,
  handleLogin,
  loginForm,
  handleLoginChange,
  authError,
  showAdmin,
  setShowAdmin,
  handleLogout,
  adminTab,
  setAdminTab,
  editor,
  handleEditorChange,
  setEditor,
  saveEditor,
  resetEditor,
  saveStatus,
  saveMessage,
  instagramVideoUrl,
  instagramVideoDownloadUrl,
  uploadInstagramVideo,
}) {
  const donationStorageKey = "paroquia-doacoes-v1";
  const [donations, setDonations] = useState(() => {
    if (typeof window === "undefined") {
      return [];
    }

    try {
      return JSON.parse(localStorage.getItem(donationStorageKey) || "[]");
    } catch {
      return [];
    }
  });

  const albunsCtx = useContext(AlbunsContext);
  const [albumForm, setAlbumForm] = useState({
    title: "",
    date: "",
    description: "",
  });
  const [editingAlbum, setEditingAlbum] = useState(null);
  const [selectedAlbumId, setSelectedAlbumId] = useState(null);
  const [photoCaption, setPhotoCaption] = useState("");
  const [photoUrlInput, setPhotoUrlInput] = useState("");
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [albumError, setAlbumError] = useState("");
  const [albumSuccess, setAlbumSuccess] = useState("");
  const [uploadingInstagramVideo, setUploadingInstagramVideo] = useState(false);
  const [instagramVideoMessage, setInstagramVideoMessage] = useState("");
  const [instagramVideoError, setInstagramVideoError] = useState(false);

  async function handleInstagramVideoChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > 50 * 1024 * 1024) {
      setInstagramVideoError(true);
      setInstagramVideoMessage("O vídeo deve ter no máximo 50 MB.");
      event.target.value = "";
      return;
    }

    setUploadingInstagramVideo(true);
    setInstagramVideoError(false);
    setInstagramVideoMessage("");
    try {
      await uploadInstagramVideo(file);
      setInstagramVideoMessage("Vídeo atualizado com sucesso.");
    } catch (error) {
      setInstagramVideoError(true);
      setInstagramVideoMessage(error.message || "Não foi possível enviar o vídeo.");
    } finally {
      setUploadingInstagramVideo(false);
      event.target.value = "";
    }
  }

  const selectedAlbum =
    albunsCtx.albuns.find((a) => a.id === selectedAlbumId) || null;

  function handleAlbumFormChange(event) {
    const { name, value } = event.target;
    setAlbumForm((prev) => ({ ...prev, [name]: value }));
    setAlbumError("");
    setAlbumSuccess("");
  }

  function startEditAlbum(album) {
    setEditingAlbum(album);
    setAlbumForm({
      title: album.title || "",
      date: album.date || "",
      description: album.description || "",
    });
    setAlbumError("");
    setAlbumSuccess("");
  }

  function cancelEditAlbum() {
    setEditingAlbum(null);
    setAlbumForm({ title: "", date: "", description: "" });
    setAlbumError("");
    setAlbumSuccess("");
  }

  async function submitAlbum(event) {
    event.preventDefault();
    setAlbumError("");
    setAlbumSuccess("");
    if (!albumForm.title.trim()) {
      setAlbumError("O título do álbum é obrigatório.");
      return;
    }
    try {
      if (editingAlbum) {
        await albunsCtx.adminUpdateAlbum(editingAlbum.id, albumForm);
        setAlbumSuccess("Álbum atualizado com sucesso!");
        setEditingAlbum(null);
      } else {
        const created = await albunsCtx.adminCreateAlbum(albumForm);
        setSelectedAlbumId(created.id);
        setAlbumSuccess("Álbum criado! Agora você já pode enviar as fotos abaixo.");
      }
      setAlbumForm({ title: "", date: "", description: "" });
    } catch (error) {
      setAlbumError(error.message || "Não foi possível salvar o álbum.");
    }
  }

  async function handleDeleteAlbum(album) {
    if (
      !window.confirm(
        `Excluir o álbum "${album.title}" e todas as suas fotos? Esta ação não pode ser desfeita.`
      )
    ) {
      return;
    }
    setAlbumError("");
    setAlbumSuccess("");
    try {
      await albunsCtx.adminDeleteAlbum(album.id);
      if (selectedAlbumId === album.id) setSelectedAlbumId(null);
      if (editingAlbum?.id === album.id) cancelEditAlbum();
      setAlbumSuccess("Álbum excluído.");
    } catch (error) {
      setAlbumError(error.message || "Não foi possível excluir o álbum.");
    }
  }

  async function handlePhotosUpload(event) {
    const files = event.target.files;
    if (!files || files.length === 0 || !selectedAlbum) return;

    for (const file of Array.from(files)) {
      if (file.size > 10 * 1024 * 1024) {
        setAlbumError(`A foto "${file.name}" excede o limite de 10 MB.`);
        event.target.value = "";
        return;
      }
    }

    setUploadingPhotos(true);
    setAlbumError("");
    setAlbumSuccess("");
    try {
      const processedFiles = await Promise.all(
        Array.from(files).map((file) => compressImageFile(file))
      );
      await albunsCtx.adminUploadPhotos(selectedAlbum.id, processedFiles, photoCaption);
      setPhotoCaption("");
      setAlbumSuccess(
        processedFiles.length === 1
          ? "Foto enviada com sucesso!"
          : `${processedFiles.length} fotos enviadas com sucesso!`
      );
    } catch (error) {
      setAlbumError(error.message || "Não foi possível enviar as fotos.");
    } finally {
      setUploadingPhotos(false);
      event.target.value = "";
    }
  }

  async function handleAddPhotoByUrl(event) {
    event.preventDefault();
    if (!selectedAlbum) return;
    if (!photoUrlInput.trim()) {
      setAlbumError("Informe o link da imagem.");
      return;
    }
    setUploadingPhotos(true);
    setAlbumError("");
    setAlbumSuccess("");
    try {
      await albunsCtx.adminAddPhotoByUrl(
        selectedAlbum.id,
        photoUrlInput.trim(),
        photoCaption
      );
      setPhotoUrlInput("");
      setPhotoCaption("");
      setAlbumSuccess("Foto adicionada ao álbum!");
    } catch (error) {
      setAlbumError(error.message || "Não foi possível adicionar a foto.");
    } finally {
      setUploadingPhotos(false);
    }
  }

  async function handleDeletePhoto(photoId) {
    if (!selectedAlbum) return;
    if (!window.confirm("Remover esta foto do álbum?")) return;
    setAlbumError("");
    setAlbumSuccess("");
    try {
      await albunsCtx.adminDeletePhoto(selectedAlbum.id, photoId);
      setAlbumSuccess("Foto removida.");
    } catch (error) {
      setAlbumError(error.message || "Não foi possível remover a foto.");
    }
  }

  async function handleSetAlbumCover(photoUrl) {
    if (!selectedAlbum) return;
    setAlbumError("");
    setAlbumSuccess("");
    try {
      await albunsCtx.adminUpdateAlbum(selectedAlbum.id, { coverUrl: photoUrl });
      setAlbumSuccess("Foto de capa atualizada!");
    } catch (error) {
      setAlbumError(error.message || "Não foi possível definir a capa.");
    }
  }

  const updateMassTime = (index, field, value) => {
    const newMassTimes = [...(editor.massTimes || [])];
    newMassTimes[index] = { ...newMassTimes[index], [field]: value };
    setEditor({ ...editor, massTimes: newMassTimes });
  };
  const removeMassTime = (index) => {
    const newMassTimes = [...(editor.massTimes || [])];
    newMassTimes.splice(index, 1);
    setEditor({ ...editor, massTimes: newMassTimes });
  };
  const addMassTime = () => {
    const newMassTimes = [
      ...(editor.massTimes || []),
      { id: Date.now().toString(), day: "", time: "", location: "" },
    ];
    setEditor({ ...editor, massTimes: newMassTimes });
  };

  const removeDonation = (donationId) => {
    if (typeof window === "undefined") {
      return;
    }

    const updatedDonations = donations.filter((donation) => donation.id !== donationId);
    localStorage.setItem(donationStorageKey, JSON.stringify(updatedDonations));
    setDonations(updatedDonations);
  };

  return (
    <section id="admin" className="admin-panel-section reveal">
      {!isAuthenticated ? (
        <div className="login-card-container">
          <div className="login-card">
            <div className="login-icon-header">
              <Lock size={28} />
            </div>
            <h2>Painel da Secretaria</h2>
            <p className="login-subtitle">
              Identifique-se para gerenciar o conteúdo do site
            </p>
            <form onSubmit={handleLogin} className="login-form">
              <div className="form-group">
                <label htmlFor="email">E-mail</label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  value={loginForm.email}
                  onChange={handleLoginChange}
                  placeholder="exemplo@diocesedesetelagoas.com"
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="password">Senha</label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  value={loginForm.password}
                  onChange={handleLoginChange}
                  placeholder="Digite sua senha secreta"
                  required
                />
              </div>
              {authError && <p className="auth-error-message">{authError}</p>}
              <button className="btn-login" type="submit">
                Entrar no Sistema
              </button>
            </form>
          </div>
        </div>
      ) : (
        <div className="admin-dashboard">
          {/* Header Dashboard */}
          <div className="dashboard-header-bar">
            <div>
              <h2>Painel Administrativo</h2>
              <p className="dashboard-subtitle">
                Bem-vindo à secretaria da Paróquia
              </p>
            </div>
            <div className="dashboard-top-actions">
              <button
                className={`btn-toggle-editor ${showAdmin ? "active" : ""}`}
                type="button"
                onClick={() => setShowAdmin((prev) => !prev)}
              >
                {showAdmin ? "Ocultar Painel" : "Exibir Painel"}
              </button>
              <button
                className="btn-admin-logout"
                type="button"
                onClick={handleLogout}
              >
                <LogOut size={16} />
                <span>Sair</span>
              </button>
            </div>
          </div>

          {showAdmin && (
            <div className="admin-layout-container">
              {/* Sidebar Navigation */}
              <aside className="admin-sidebar">
                <nav className="admin-sidebar-nav">
                  <button
                    type="button"
                    className={`sidebar-tab-btn ${adminTab === "geral" ? "active" : ""}`}
                    onClick={() => setAdminTab("geral")}
                  >
                    <Settings size={18} />
                    <span>Configurações Gerais</span>
                  </button>
                  <button
                    type="button"
                    className={`sidebar-tab-btn ${adminTab === "contato" ? "active" : ""}`}
                    onClick={() => setAdminTab("contato")}
                  >
                    <Phone size={18} />
                    <span>Secretaria & Contatos</span>
                  </button>
                  <button
                    type="button"
                    className={`sidebar-tab-btn ${adminTab === "celebracoes" ? "active" : ""}`}
                    onClick={() => setAdminTab("celebracoes")}
                  >
                    <Calendar size={18} />
                    <span>Horários & Missas</span>
                  </button>
                  <button
                    type="button"
                    className={`sidebar-tab-btn ${adminTab === "comunidade" ? "active" : ""}`}
                    onClick={() => setAdminTab("comunidade")}
                  >
                    <Users size={18} />
                    <span>Clero & Comunidades</span>
                  </button>
                  <button
                    type="button"
                    className={`sidebar-tab-btn ${adminTab === "links" ? "active" : ""}`}
                    onClick={() => setAdminTab("links")}
                  >
                    <LinkIcon size={18} />
                    <span>Links & Mapas</span>
                  </button>
                  <button
                    type="button"
                    className={`sidebar-tab-btn ${adminTab === "instagram" ? "active" : ""}`}
                    onClick={() => setAdminTab("instagram")}
                  >
                    <Film size={18} />
                    <span>Destaque do Instagram</span>
                  </button>
                  <button
                    type="button"
                    className={`sidebar-tab-btn ${adminTab === "avisos" ? "active" : ""}`}
                    onClick={() => setAdminTab("avisos")}
                  >
                    <Megaphone size={18} />
                    <span>Avisos / Mural</span>
                  </button>
                  <button
                    type="button"
                    className={`sidebar-tab-btn ${adminTab === "doacoes" ? "active" : ""}`}
                    onClick={() => setAdminTab("doacoes")}
                  >
                    <HandCoins size={18} />
                    <span>Doações</span>
                  </button>
                  <button
                    type="button"
                    className={`sidebar-tab-btn ${adminTab === "albuns" ? "active" : ""}`}
                    onClick={() => setAdminTab("albuns")}
                  >
                    <Images size={18} />
                    <span>Álbum de Fotos</span>
                  </button>
                </nav>
              </aside>

              {/* Main Content Form Card */}
              <div className="admin-content-card">
                <div className="admin-card-header">
                  <h3>
                    {adminTab === "geral" && "Geral"}
                    {adminTab === "contato" && "Secretaria & Contatos"}
                    {adminTab === "celebracoes" && "Horários & Celebrações"}
                    {adminTab === "comunidade" && "Clero & Comunidades"}
                    {adminTab === "links" && "Links & Mapas"}
                    {adminTab === "instagram" && "Destaque do Instagram"}
                    {adminTab === "avisos" && "Avisos / Mural"}
                    {adminTab === "doacoes" && "Doações recebidas"}
                    {adminTab === "albuns" && "Álbum de Fotos"}
                  </h3>
                  <p className="tab-explanation">
                    {adminTab === "geral" &&
                      "Configure o nome principal da paróquia e os textos de destaque da página inicial."}
                    {adminTab === "contato" &&
                      "Mantenha atualizado o telefone de contato, WhatsApp, e-mail, horários de atendimento da secretaria e endereço."}
                    {adminTab === "celebracoes" &&
                      "Organize os horários de missas regulares, forania e ano de criação."}
                    {adminTab === "comunidade" &&
                      "Edite a lista de sacerdotes e ministros responsáveis (um por linha) e a descrição rápida de comunidades."}
                    {adminTab === "links" &&
                      "Atualize os links oficiais de redes sociais da diocese, posts incorporados e o link do Google Maps."}
                    {adminTab === "instagram" &&
                      "Troque somente o vídeo exibido no destaque do Instagram. Os demais dados e conteúdos do site não serão alterados."}
                    {adminTab === "avisos" &&
                      "Escreva avisos e comunicados (um por linha) que aparecerão em destaque dourado imediatamente acima do calendário de celebrações."}
                    {adminTab === "doacoes" &&
                      "Veja as doações registradas pelos fiéis com nome, telefone e valor."}
                    {adminTab === "albuns" &&
                      "Crie álbuns de fotos das festas, missas e eventos da paróquia e envie imagens diretamente do seu computador ou celular."}
                  </p>
                </div>

                <div className="admin-fields-grid">
                  {adminTab === "geral" && (
                    <div className="admin-fields-stack">
                      <div className="form-group-admin">
                        <label>Nome da Paróquia</label>
                        <input
                          name="name"
                          value={editor.name || ""}
                          onChange={handleEditorChange}
                          placeholder="Ex: Paróquia Nossa Senhora do Carmo"
                        />
                        <span className="field-hint">
                          Exibido no cabeçalho, rodapé e títulos principais.
                        </span>
                      </div>
                      <div className="form-group-admin">
                        <label>Título Principal do Site (Hero)</label>
                        <input
                          name="heroTitle"
                          value={editor.heroTitle || ""}
                          onChange={handleEditorChange}
                          placeholder="Ex: Paróquia Nossa Senhora do Carmo - Paraopeba"
                        />
                        <span className="field-hint">
                          O texto principal com letras garrafais no topo da página.
                        </span>
                      </div>
                      <div className="form-group-admin">
                        <label>Subtítulo de Introdução (Hero)</label>
                        <textarea
                          name="heroText"
                          value={editor.heroText || ""}
                          onChange={handleEditorChange}
                          placeholder="Escreva um breve resumo..."
                          rows="3"
                        />
                        <span className="field-hint">
                          Breve resumo explicativo logo abaixo do título do topo.
                        </span>
                      </div>
                    </div>
                  )}

                  {adminTab === "contato" && (
                    <div className="admin-fields-stack">
                      <div className="admin-fields-row">
                        <div className="form-group-admin">
                          <label>Telefone / Celular</label>
                          <input
                            name="phone"
                            value={editor.phone || ""}
                            onChange={handleEditorChange}
                            placeholder="(31) 3714-1018"
                          />
                          <span className="field-hint">
                            Usado nos links de clique para chamada e WhatsApp.
                          </span>
                        </div>
                        <div className="form-group-admin">
                          <label>E-mail</label>
                          <input
                            name="email"
                            value={editor.email || ""}
                            onChange={handleEditorChange}
                            placeholder="paroquia@diocesis.com"
                          />
                        </div>
                      </div>
                      <div className="admin-fields-row">
                        <div className="form-group-admin">
                          <label>Horário de Atendimento da Secretaria</label>
                          <input
                            name="officeHours"
                            value={editor.officeHours || ""}
                            onChange={handleEditorChange}
                            placeholder="Segunda a Sexta: 08h às 12h e 13h às 17h"
                          />
                        </div>
                        <div className="form-group-admin">
                          <label>Responsável / Secretária(o)</label>
                          <input
                            name="secretary"
                            value={editor.secretary || ""}
                            onChange={handleEditorChange}
                            placeholder="Nome do secretário(a) paroquial"
                          />
                        </div>
                      </div>
                      <div className="admin-fields-row">
                        <div className="form-group-admin" style={{ flex: 2 }}>
                          <label>Endereço Completo</label>
                          <input
                            name="address"
                            value={editor.address || ""}
                            onChange={handleEditorChange}
                            placeholder="Rua, Número, Bairro, Cidade"
                          />
                        </div>
                        <div className="form-group-admin" style={{ flex: 1 }}>
                          <label>CEP</label>
                          <input
                            name="zipCode"
                            value={editor.zipCode || ""}
                            onChange={handleEditorChange}
                            placeholder="35774-000"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {adminTab === "celebracoes" && (
                    <div className="admin-fields-stack">
                      <div className="form-group-admin">
                        <label>Subtítulo do Calendário</label>
                        <input
                          name="celebrationsNote"
                          value={editor.celebrationsNote || ""}
                          onChange={handleEditorChange}
                          placeholder="Texto que convida a interagir com o calendário"
                        />
                      </div>
                      <div className="mass-times-management-card">
                        <div className="mass-times-header">
                          <h4>Horários Regulares das Missas</h4>
                          <button
                            type="button"
                            onClick={addMassTime}
                            className="btn-add-regular-time"
                          >
                            <Plus size={16} />
                            <span>Adicionar Horário</span>
                          </button>
                        </div>
                        <div className="mass-times-table-container">
                          {(editor.massTimes || []).length === 0 ? (
                            <div className="empty-mass-times">
                              Nenhum horário cadastrado. Clique em Adicionar.
                            </div>
                          ) : (
                            <div className="mass-times-list">
                              {(editor.massTimes || []).map((mt, index) => (
                                <div key={index} className="mass-time-item">
                                  <div className="mass-time-field">
                                    <input
                                      value={mt.day || ""}
                                      onChange={(e) =>
                                        updateMassTime(index, "day", e.target.value)
                                      }
                                      placeholder="Ex: Domingo, 1° Sexta"
                                      className="inline-input"
                                    />
                                  </div>
                                  <div className="mass-time-field">
                                    <input
                                      value={mt.time || ""}
                                      onChange={(e) =>
                                        updateMassTime(index, "time", e.target.value)
                                      }
                                      placeholder="Ex: 19:30"
                                      className="inline-input"
                                    />
                                  </div>
                                  <div className="mass-time-field mass-time-field-wide">
                                    <input
                                      value={mt.location || ""}
                                      onChange={(e) =>
                                        updateMassTime(index, "location", e.target.value)
                                      }
                                      placeholder="Ex: Matriz"
                                      className="inline-input"
                                    />
                                  </div>
                                  <div className="mass-time-actions">
                                    <button
                                      type="button"
                                      onClick={() => removeMassTime(index)}
                                      className="btn-remove-time"
                                      title="Remover este horário"
                                    >
                                      <Trash2 size={16} />
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="admin-fields-row">
                        <div className="form-group-admin">
                          <label>Forania</label>
                          <input
                            name="forania"
                            value={editor.forania || ""}
                            onChange={handleEditorChange}
                            placeholder="Nome da Forania da Diocese"
                          />
                        </div>
                        <div className="form-group-admin">
                          <label>Ano de Fundação / Criação</label>
                          <input
                            name="foundedYear"
                            value={editor.foundedYear || ""}
                            onChange={handleEditorChange}
                            placeholder="Ex: 1840"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {adminTab === "comunidade" && (
                    <div className="admin-fields-stack">
                      <div className="form-group-admin">
                        <label>Clero e Padres Responsáveis (um por linha)</label>
                        <textarea
                          name="clergyText"
                          value={editor.clergyText || ""}
                          onChange={handleEditorChange}
                          placeholder="Sacerdotes da paróquia..."
                          rows="5"
                        />
                        <span className="field-hint">
                          Insira o nome completo de cada sacerdote por linha. Use parênteses para especificar cargos como (Pe.), (Vigário), etc.
                        </span>
                      </div>
                      <div className="form-group-admin">
                        <label>Resumo/Lista de Comunidades Atendidas</label>
                        <textarea
                          name="communitiesShort"
                          value={editor.communitiesShort || ""}
                          onChange={handleEditorChange}
                          placeholder="Lista de igrejas capelas e comunidades atendidas..."
                          rows="4"
                        />
                        <span className="field-hint">
                          Breve texto sobre as comunidades e distritos pertencentes à paróquia.
                        </span>
                      </div>
                    </div>
                  )}

                  {adminTab === "links" && (
                    <div className="admin-fields-stack">
                      <div className="form-group-admin">
                        <label>Link da Página Oficial na Diocese</label>
                        <input
                          name="diocesePage"
                          value={editor.diocesePage || ""}
                          onChange={handleEditorChange}
                          placeholder="https://diocesedesetelagoas.com.br/..."
                        />
                      </div>
                      <div className="form-group-admin">
                        <label>Link do Perfil do Instagram</label>
                        <input
                          name="instagramProfile"
                          value={editor.instagramProfile || ""}
                          onChange={handleEditorChange}
                          placeholder="https://www.instagram.com/suaparquia"
                        />
                      </div>
                      <div className="form-group-admin">
                        <label>Link de Incorporação (Embed) do Post do Instagram</label>
                        <input
                          name="instagramPost"
                          value={editor.instagramPost || ""}
                          onChange={handleEditorChange}
                          placeholder="https://www.instagram.com/p/.../embed/"
                        />
                        <span className="field-hint">
                          Cole o link do post com o sufixo &quot;/embed/&quot; para exibir a pré-visualização.
                        </span>
                      </div>
                      <div className="form-group-admin">
                        <label>Link de Incorporação (Embed) do Mapa do Google Maps</label>
                        <textarea
                          name="mapEmbed"
                          value={editor.mapEmbed || ""}
                          onChange={handleEditorChange}
                          placeholder="Insira a URL 'src' da tag <iframe> de compartilhamento..."
                          rows="3"
                        />
                        <span className="field-hint">
                          Extraia apenas a URL que fica dentro do atributo src=&quot;...&quot; do código de incorporação do Google Maps.
                        </span>
                      </div>
                    </div>
                  )}

                  {adminTab === "instagram" && (
                    <div className="admin-fields-stack">
                      <div className="instagram-video-admin-preview">
                        <video
                          key={instagramVideoUrl}
                          src={instagramVideoUrl}
                          controls
                          playsInline
                          preload="metadata"
                        >
                          Seu navegador não suporta a reprodução deste vídeo.
                        </video>
                      </div>
                      <div className="form-group-admin">
                        <label htmlFor="instagram-video-upload">Vídeo em destaque</label>
                        <input
                          id="instagram-video-upload"
                          type="file"
                          accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
                          onChange={handleInstagramVideoChange}
                          disabled={uploadingInstagramVideo}
                        />
                        <span className="field-hint">
                          Selecione um vídeo MP4, WebM ou MOV de até 50 MB. Ao enviar, somente o vídeo desta publicação será substituído.
                        </span>
                      </div>
                      <div className="instagram-video-admin-actions">
                        <a
                          className="btn-toggle-editor"
                          href={instagramVideoDownloadUrl}
                          download="destaque-instagram"
                        >
                          <Download size={17} />
                          <span>Baixar vídeo atual</span>
                        </a>
                        {uploadingInstagramVideo && (
                          <span className="field-hint">Enviando vídeo...</span>
                        )}
                      </div>
                      {instagramVideoMessage && (
                        <div
                          className={`save-message-alert ${instagramVideoError ? "alert-error" : "alert-success"}`}
                          role="status"
                        >
                          {instagramVideoMessage}
                        </div>
                      )}
                    </div>
                  )}

                  {adminTab === "avisos" && (
                    <div className="admin-fields-stack">
                      <div className="form-group-admin">
                        <label>Mural de Avisos Gerais (Um por linha)</label>
                        <textarea
                          name="noticesText"
                          value={editor.noticesText || ""}
                          onChange={handleEditorChange}
                          placeholder="Escreva um aviso por linha..."
                          rows="8"
                        />
                        <span className="field-hint">
                          Cada linha inserida criará um novo item com marcadores de aviso na página pública.
                        </span>
                      </div>
                    </div>
                  )}

                  {adminTab === "albuns" && (
                    <div className="admin-fields-stack">
                      <div className="mass-times-management-card">
                        <div className="mass-times-header">
                          <h4>
                            {editingAlbum
                              ? `Editar álbum: ${editingAlbum.title}`
                              : "Criar Novo Álbum"}
                          </h4>
                          {editingAlbum && (
                            <button
                              type="button"
                              onClick={cancelEditAlbum}
                              className="btn-toggle-editor"
                            >
                              Cancelar edição
                            </button>
                          )}
                        </div>
                        <form onSubmit={submitAlbum}>
                          <div className="admin-fields-row">
                            <div className="form-group-admin">
                              <label>Título do Álbum *</label>
                              <input
                                name="title"
                                value={albumForm.title}
                                onChange={handleAlbumFormChange}
                                placeholder="Ex: Festa de Nossa Senhora do Carmo 2026"
                                required
                              />
                            </div>
                            <div className="form-group-admin">
                              <label>Data do Evento</label>
                              <input
                                name="date"
                                value={albumForm.date}
                                onChange={handleAlbumFormChange}
                                placeholder="Ex: 16 de julho de 2026"
                              />
                            </div>
                          </div>
                          <div className="form-group-admin">
                            <label>Descrição (opcional)</label>
                            <textarea
                              name="description"
                              rows="2"
                              value={albumForm.description}
                              onChange={handleAlbumFormChange}
                              placeholder="Breve descrição sobre a celebração ou evento..."
                            />
                          </div>
                          {albumError && (
                            <div className="save-message-alert alert-error">{albumError}</div>
                          )}
                          {albumSuccess && (
                            <div className="save-message-alert alert-success">{albumSuccess}</div>
                          )}
                          <div className="admin-card-actions" style={{ marginTop: "1rem" }}>
                            <button className="btn-admin-save" type="submit">
                              <Save size={18} />
                              <span>{editingAlbum ? "Salvar álbum" : "Criar álbum"}</span>
                            </button>
                          </div>
                        </form>
                      </div>

                      <div className="mass-times-management-card">
                        <div className="mass-times-header">
                          <h4>Álbuns cadastrados ({albunsCtx.albuns.length})</h4>
                        </div>
                        {albunsCtx.loading ? (
                          <p className="field-hint">Carregando álbuns...</p>
                        ) : albunsCtx.albuns.length === 0 ? (
                          <p className="field-hint">
                            Nenhum álbum criado ainda. Crie o primeiro álbum acima para enviar fotos.
                          </p>
                        ) : (
                          <div className="mass-times-list">
                            {albunsCtx.albuns.map((album) => {
                              const cover = resolveAlbumPhotoUrl(
                                album.coverUrl || album.photos?.[0]?.url || ""
                              );
                              const isSelected = selectedAlbumId === album.id;
                              const count = album.photosCount ?? album.photos?.length ?? 0;

                              return (
                                <div
                                  key={album.id}
                                  className="mass-time-item"
                                  style={{
                                    gridTemplateColumns: "72px minmax(0,1fr) auto",
                                    alignItems: "center",
                                    borderColor: isSelected ? "var(--accent)" : undefined,
                                  }}
                                >
                                  <div
                                    style={{
                                      width: "72px",
                                      height: "54px",
                                      borderRadius: "8px",
                                      overflow: "hidden",
                                      background: "rgba(0,0,0,0.08)",
                                      display: "flex",
                                      alignItems: "center",
                                      justifyContent: "center",
                                    }}
                                  >
                                    {cover ? (
                                      <img
                                        src={cover}
                                        alt={album.title}
                                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                                      />
                                    ) : (
                                      <Images size={22} style={{ opacity: 0.45 }} />
                                    )}
                                  </div>
                                  <div className="mass-time-field">
                                    <strong>{album.title}</strong>
                                    <div style={{ fontSize: "0.82rem", color: "var(--muted)", marginTop: "0.2rem" }}>
                                      {album.date ? `${album.date} • ` : ""}
                                      {count} {count === 1 ? "foto" : "fotos"}
                                    </div>
                                  </div>
                                  <div className="mass-time-actions" style={{ gap: "0.5rem", flexWrap: "wrap" }}>
                                    <button
                                      type="button"
                                      className={`btn-toggle-editor ${isSelected ? "active" : ""}`}
                                      onClick={() =>
                                        setSelectedAlbumId(isSelected ? null : album.id)
                                      }
                                    >
                                      {isSelected ? "Fechar fotos" : "Fotos"}
                                    </button>
                                    <button
                                      type="button"
                                      className="btn-toggle-editor"
                                      onClick={() => startEditAlbum(album)}
                                    >
                                      Editar
                                    </button>
                                    <button
                                      type="button"
                                      className="btn-remove-time"
                                      onClick={() => handleDeleteAlbum(album)}
                                      title="Excluir álbum"
                                      style={{ margin: 0 }}
                                    >
                                      <Trash2 size={16} />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {selectedAlbum && (
                        <div className="mass-times-management-card">
                          <div className="mass-times-header">
                            <h4>Fotos de: {selectedAlbum.title}</h4>
                            <span className="field-hint">
                              {(selectedAlbum.photos || []).length}{" "}
                              {(selectedAlbum.photos || []).length === 1 ? "foto" : "fotos"}
                            </span>
                          </div>

                          <div className="form-group-admin" style={{ marginBottom: "1rem" }}>
                            <label>Legenda opcional (aplicada às próximas fotos enviadas)</label>
                            <input
                              type="text"
                              value={photoCaption}
                              onChange={(e) => setPhotoCaption(e.target.value)}
                              placeholder="Ex: Procissão de abertura na Igreja Matriz"
                            />
                          </div>

                          <div className="form-group-admin" style={{ marginBottom: "1rem" }}>
                            <label htmlFor="album-photos-upload">
                              <Upload size={15} style={{ verticalAlign: "middle", marginRight: "0.35rem" }} />
                              Enviar fotos do computador ou celular (JPG, PNG, WebP — até 10 MB cada)
                            </label>
                            <input
                              id="album-photos-upload"
                              type="file"
                              accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                              multiple
                              onChange={handlePhotosUpload}
                              disabled={uploadingPhotos}
                            />
                            {uploadingPhotos && (
                              <span className="field-hint">Enviando fotos... aguarde.</span>
                            )}
                          </div>

                          <form
                            onSubmit={handleAddPhotoByUrl}
                            style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap", marginBottom: "1.25rem" }}
                          >
                            <input
                              type="url"
                              value={photoUrlInput}
                              onChange={(e) => setPhotoUrlInput(e.target.value)}
                              placeholder="Ou cole o link (URL) de uma imagem externa..."
                              style={{ flex: "1 1 240px" }}
                              disabled={uploadingPhotos}
                            />
                            <button
                              type="submit"
                              className="btn-toggle-editor"
                              disabled={uploadingPhotos}
                            >
                              <Plus size={15} /> Adicionar por link
                            </button>
                          </form>

                          {(selectedAlbum.photos || []).length === 0 ? (
                            <p className="field-hint">
                              Este álbum ainda não tem fotos. Selecione arquivos acima para começar.
                            </p>
                          ) : (
                            <div
                              style={{
                                display: "grid",
                                gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))",
                                gap: "0.85rem",
                              }}
                            >
                              {selectedAlbum.photos.map((photo) => {
                                const src = resolveAlbumPhotoUrl(photo.url);
                                const isCover = selectedAlbum.coverUrl === photo.url;
                                return (
                                  <div
                                    key={photo.id}
                                    style={{
                                      border: isCover
                                        ? "2px solid var(--accent)"
                                        : "1px solid var(--border)",
                                      borderRadius: "10px",
                                      overflow: "hidden",
                                      background: "var(--surface)",
                                      display: "flex",
                                      flexDirection: "column",
                                    }}
                                  >
                                    <div style={{ aspectRatio: "4 / 3", overflow: "hidden" }}>
                                      <img
                                        src={src}
                                        alt={photo.caption || selectedAlbum.title}
                                        style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                                      />
                                    </div>
                                    {photo.caption && (
                                      <div
                                        style={{
                                          fontSize: "0.76rem",
                                          color: "var(--muted)",
                                          padding: "0.35rem 0.5rem 0",
                                          overflow: "hidden",
                                          textOverflow: "ellipsis",
                                          whiteSpace: "nowrap",
                                        }}
                                        title={photo.caption}
                                      >
                                        {photo.caption}
                                      </div>
                                    )}
                                    <div
                                      style={{
                                        display: "flex",
                                        justifyContent: "space-between",
                                        alignItems: "center",
                                        gap: "0.35rem",
                                        padding: "0.45rem 0.5rem",
                                      }}
                                    >
                                      <button
                                        type="button"
                                        className="btn-toggle-editor"
                                        style={{ fontSize: "0.74rem", padding: "0.25rem 0.5rem" }}
                                        onClick={() => handleSetAlbumCover(photo.url)}
                                        disabled={isCover}
                                        title="Definir como foto de capa"
                                      >
                                        <Star size={12} style={{ marginRight: "0.2rem" }} />
                                        {isCover ? "Capa" : "Usar capa"}
                                      </button>
                                      <button
                                        type="button"
                                        className="btn-remove-time"
                                        style={{ margin: 0, padding: "0.3rem" }}
                                        onClick={() => handleDeletePhoto(photo.id)}
                                        title="Remover foto"
                                      >
                                        <Trash2 size={14} />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {adminTab === "doacoes" && (
                    <div className="admin-fields-stack">
                      <div className="form-group-admin">
                        <div className="donation-header-row">
                          <label>Doações recebidas</label>
                        </div>
                        {donations.length === 0 ? (
                          <p className="field-hint">Ainda não há doações registradas.</p>
                        ) : (
                          <div className="donation-list">
                            {donations.map((donation) => (
                              <div key={donation.id} className="donation-item">
                                <div>
                                  <strong>{donation.name}</strong>
                                  <p>{donation.phone}</p>
                                </div>
                                <div className="donation-item-actions">
                                  <div className="donation-value">{donation.value}</div>
                                  <button
                                    type="button"
                                    className="donation-clear-btn"
                                    onClick={() => removeDonation(donation.id)}
                                    title="Remover doação"
                                  >
                                    ×
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer Save & Restore Actions */}
                {adminTab !== "instagram" && adminTab !== "albuns" && (
                  <div className="admin-card-actions">
                  <button
                    className="btn-admin-save"
                    type="button"
                    onClick={saveEditor}
                  >
                    <Save size={18} />
                    <span>Salvar Alterações</span>
                  </button>
                  <button
                    className="btn-admin-reset"
                    type="button"
                    onClick={resetEditor}
                  >
                    <RotateCcw size={18} />
                    <span>Restaurar Padrão</span>
                  </button>
                  </div>
                )}

                {adminTab !== "instagram" && adminTab !== "albuns" && saveMessage && (
                  <div
                    className={`save-message-alert ${saveStatus === "success" ? "alert-success" : "alert-error"}`}
                  >
                    {saveMessage}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
