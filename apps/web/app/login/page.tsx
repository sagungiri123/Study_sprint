import {
  BookOpen,
  GraduationCap,
  CalendarCheck2,
  Files,
  LockKeyhole,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";

export const dynamic = "force-dynamic";

const messages: Record<string, string> = {
  invalid_state:
    "That sign-in request expired or could not be verified. Please try again.",
  access_denied:
    "Google sign-in was cancelled. You can try again when you are ready.",
  account_not_allowed:
    "Sign-in could not be completed with this account. Please try again with a valid Google account.",
  authentication_failed:
    "Sign-in could not be completed. Please try again or check the Google OAuth configuration.",
};

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <main className="login-split-page">
      {/* Ambient dark wash over the study photo */}
      <div className="login-bg-overlay" aria-hidden="true" />

      {/* Left hero area: highlights the lamp-lit study book photo */}
      <section className="login-hero-view">
        <div className="login-brand-pill">
          <span className="brand-logo-icon">
            <BookOpen size={18} />
          </span>
          <span className="brand-title">studysprint.</span>
          <span className="workspace-badge">
            <LockKeyhole size={11} />
            Private workspace
          </span>
        </div>

        <div className="login-hero-caption">
          <span className="hero-tagline">Small steps. Stronger answers.</span>
          <p>
            A calm, distraction-free space for your semesters, routines, and past papers.
          </p>
        </div>
      </section>

      {/* Right side: Frosted Glass Panel matching Image 1 */}
      <aside className="login-glass-column">
        <div className="glass-column-body">
          {/* Minimalist Logo Icon Header (like Image 1) */}
          <div className="glass-logo-wrapper">
            <div className="glass-icon-circle">
              <BookOpen size={30} strokeWidth={1.75} />
            </div>
            <span className="glass-brand-sub">STUDY SPRINT</span>
          </div>

          <div className="glass-text-header">
            <h1>A clear plan.<br />A calmer exam season.</h1>
            <p>
              Bring your syllabus, daily study blocks, and past exam questions into one clear focus.
            </p>
          </div>

          <div className="glass-features-list">
            <div className="glass-feature-chip">
              <GraduationCap size={16} />
              <span>A separate plan for each semester</span>
            </div>
            <div className="glass-feature-chip">
              <CalendarCheck2 size={16} />
              <span>Progress that tracks your real effort</span>
            </div>
            <div className="glass-feature-chip">
              <Files size={16} />
              <span>Your own past-paper question bank</span>
            </div>
          </div>

          {error && (
            <div className="login-error-glass" role="alert">
              {messages[error] || messages.authentication_failed}
            </div>
          )}

          <div className="glass-auth-actions">
            <a className="google-signin-glass" href="/api/auth/google">
              <span className="google-mark">G</span>
              <span>Continue with Google</span>
              <ArrowRight size={16} />
            </a>

            <div className="glass-privacy-row">
              <ShieldCheck size={14} />
              <span>Your plans and papers stay private in your account.</span>
            </div>
          </div>

          <footer className="glass-column-footer">
            <span>Account created automatically on first sign-in</span>
          </footer>
        </div>
      </aside>
    </main>
  );
}
