import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  BookOpen,
  Check,
  Edit3,
  Globe,
  LogIn,
  LogOut,
  Plus,
  Save,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import type { SokBlogPost, SokUserProfileData } from '../../sok/types';

interface BlogProfilePanelProps {
  user: User | null;
  authLoading: boolean;
  onOneClickGoogleLogin: () => Promise<void>;
  onSignOut: () => Promise<void>;
  profile: SokUserProfileData;
  onSaveProfile: (next: SokUserProfileData) => Promise<void>;
  posts: SokBlogPost[];
  onSavePost: (post: Omit<SokBlogPost, 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
  onClose?: () => void;
  asModal?: boolean;
}

export const BlogProfilePanel: React.FC<BlogProfilePanelProps> = ({
  user,
  authLoading,
  onOneClickGoogleLogin,
  onSignOut,
  profile,
  onSaveProfile,
  posts,
  onSavePost,
  onDeletePost,
  onClose,
  asModal = false,
}) => {
  const [draftProfile, setDraftProfile] = useState<SokUserProfileData>(profile);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);

  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [postTitle, setPostTitle] = useState('');
  const [postCategory, setPostCategory] = useState('Novidades S.O.K');
  const [postSummary, setPostSummary] = useState('');
  const [postContent, setPostContent] = useState('');
  const [postPublished, setPostPublished] = useState(true);
  const [savingPost, setSavingPost] = useState(false);
  const [showEditor, setShowEditor] = useState(false);

  useEffect(() => {
    setDraftProfile(profile);
  }, [profile]);

  const handleSaveProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await onSaveProfile(draftProfile);
      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 2500);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleStartNewPost = () => {
    setEditingPostId(null);
    setPostTitle('');
    setPostCategory('Novidades S.O.K');
    setPostSummary('');
    setPostContent('');
    setPostPublished(true);
    setShowEditor(true);
  };

  const handleStartEditPost = (post: SokBlogPost) => {
    setEditingPostId(post.id);
    setPostTitle(post.title);
    setPostCategory(post.category);
    setPostSummary(post.summary);
    setPostContent(post.content);
    setPostPublished(post.published);
    setShowEditor(true);
  };

  const handleSavePostSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postTitle.trim() || !postContent.trim()) return;
    setSavingPost(true);
    try {
      await onSavePost({
        id: editingPostId || `post_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: postTitle.trim(),
        category: postCategory.trim() || 'Geral',
        summary: postSummary.trim() || postContent.trim().slice(0, 140),
        content: postContent.trim(),
        published: postPublished,
      });
      setShowEditor(false);
    } finally {
      setSavingPost(false);
    }
  };

  const innerContent = (
    <div className="space-y-6">
      {/* 1-Click Google Login Account Banner */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0D1320] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          {user?.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName || 'Perfil'}
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-2xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
            />
          ) : (
            <div className="w-12 h-12 rounded-2xl bg-blue-600/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <UserIcon className="w-6 h-6" />
            </div>
          )}
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white truncate">
              {user ? draftProfile.displayName || user.displayName || 'Conta Google Ativa' : 'Blog & Perfil K-AI APP'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {user
                ? `${user.email || 'Conectado'} · Conta salva e sincronizada automaticamente`
                : 'Entre com 1 clique pelo Google (sem cadastro nem formulários) para salvar tudo na nuvem.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sair</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={authLoading}
              onClick={() => void onOneClickGoogleLogin()}
              className="min-h-[44px] px-5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <LogIn className="w-4 h-4" />
              <span>{authLoading ? 'Ativando conta...' : 'Entrar com Google (1 clique)'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Editable Profile Form */}
      <form
        onSubmit={(e) => void handleSaveProfileSubmit(e)}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
              Editar Perfil do Criador
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Personalize seu nome, bio e título do blog diretamente dentro do aplicativo.
            </p>
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="min-h-[38px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {profileSaved ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
            <span>{savingProfile ? 'Salvando...' : profileSaved ? 'Salvo!' : 'Salvar Perfil'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1 text-xs">
            <span className="font-medium text-slate-600 dark:text-slate-300">Nome no Perfil</span>
            <input
              type="text"
              value={draftProfile.displayName}
              onChange={(e) => setDraftProfile((p) => ({ ...p, displayName: e.target.value }))}
              maxLength={120}
              className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1320] text-sm text-slate-900 dark:text-white"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-medium text-slate-600 dark:text-slate-300">Título do Blog</span>
            <input
              type="text"
              value={draftProfile.blogTitle}
              onChange={(e) => setDraftProfile((p) => ({ ...p, blogTitle: e.target.value }))}
              maxLength={120}
              className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1320] text-sm text-slate-900 dark:text-white"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-medium text-slate-600 dark:text-slate-300">Função / Especialidade</span>
            <input
              type="text"
              value={draftProfile.roleLabel}
              onChange={(e) => setDraftProfile((p) => ({ ...p, roleLabel: e.target.value }))}
              maxLength={100}
              className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1320] text-sm text-slate-900 dark:text-white"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-medium text-slate-600 dark:text-slate-300">Site / Link</span>
            <input
              type="url"
              value={draftProfile.websiteUrl}
              onChange={(e) => setDraftProfile((p) => ({ ...p, websiteUrl: e.target.value }))}
              maxLength={300}
              className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1320] text-sm text-slate-900 dark:text-white"
            />
          </label>
        </div>

        <label className="block space-y-1 text-xs">
          <span className="font-medium text-slate-600 dark:text-slate-300">Biografia</span>
          <textarea
            rows={2}
            value={draftProfile.bio}
            onChange={(e) => setDraftProfile((p) => ({ ...p, bio: e.target.value }))}
            maxLength={400}
            className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1320] text-sm text-slate-900 dark:text-white resize-none"
          />
        </label>
      </form>

      {/* Blog Articles Section */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-blue-600" />
            <div>
              <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                {draftProfile.blogTitle || 'Meu Blog Korvil'}
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Crie, edite e publique notas, diários e atualizações do seu projeto.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleStartNewPost}
            className="min-h-[38px] px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nova Publicação</span>
          </button>
        </div>

        {showEditor && (
          <form
            onSubmit={(e) => void handleSavePostSubmit(e)}
            className="rounded-xl border border-blue-600/30 bg-blue-600/5 p-4 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                required
                placeholder="Título do artigo"
                value={postTitle}
                onChange={(e) => setPostTitle(e.target.value)}
                maxLength={160}
                className="sm:col-span-2 min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1320] text-sm text-slate-900 dark:text-white"
              />
              <input
                type="text"
                placeholder="Categoria"
                value={postCategory}
                onChange={(e) => setPostCategory(e.target.value)}
                maxLength={60}
                className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1320] text-sm text-slate-900 dark:text-white"
              />
            </div>

            <input
              type="text"
              placeholder="Resumo curto (opcional)"
              value={postSummary}
              onChange={(e) => setPostSummary(e.target.value)}
              maxLength={400}
              className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1320] text-xs text-slate-900 dark:text-white"
            />

            <textarea
              rows={5}
              required
              placeholder="Escreva o conteúdo da publicação..."
              value={postContent}
              onChange={(e) => setPostContent(e.target.value)}
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1320] text-sm text-slate-900 dark:text-white"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={postPublished}
                  onChange={(e) => setPostPublished(e.target.checked)}
                />
                <span>Publicar imediatamente no blog</span>
              </label>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowEditor(false)}
                  className="min-h-[36px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingPost}
                  className="min-h-[36px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {savingPost ? 'Publicando...' : editingPostId ? 'Salvar Alterações' : 'Publicar no Blog'}
                </button>
              </div>
            </div>
          </form>
        )}

        {posts.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Nenhuma publicação criada ainda. Clique em "Nova Publicação" para escrever no seu blog.
          </p>
        ) : (
          <div className="space-y-3">
            {posts.map((post) => (
              <article
                key={post.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0D1320] p-4 space-y-2"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-slate-900 dark:text-white text-sm">
                        {post.title}
                      </span>
                      <span className="text-blue-600 dark:text-blue-400 font-medium">
                        {post.category}
                      </span>
                      <span className="inline-flex items-center gap-1 text-slate-400">
                        <Globe className="w-3 h-3" />
                        {post.published ? 'Publicado' : 'Rascunho'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {new Date(post.updatedAt).toLocaleString('pt-BR')}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleStartEditPost(post)}
                      className="min-w-[34px] min-h-[34px] rounded-lg flex items-center justify-center text-slate-500 hover:text-blue-600 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
                      aria-label={`Editar ${post.title}`}
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeletePost(post.id)}
                      className="min-w-[34px] min-h-[34px] rounded-lg flex items-center justify-center text-slate-500 hover:text-red-500 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
                      aria-label={`Excluir ${post.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                  {post.content}
                </p>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  if (!asModal) return innerContent;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="blog-profile-title"
    >
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <h3 id="blog-profile-title" className="text-base font-semibold text-slate-900 dark:text-white">
            Blog & Perfil K-AI APP
          </h3>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Fechar Blog e Perfil"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <div className="flex-1 overflow-y-auto p-5">{innerContent}</div>
      </div>
    </div>
  );
};
