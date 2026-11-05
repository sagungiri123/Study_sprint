import {
  BookOpen,
  GraduationCap,
  CalendarCheck2,
  Files,
  LockKeyhole,
  ArrowRight,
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
    <main className="login-page">
      <div className="login-brand">
        <span className="brand-icon">
          <BookOpen size={25} />
        </span>
        <span>studysprint.</span>
        <span className="private-pill">
          <LockKeyhole size={12} />
          Private workspace
        </span>
      </div>
      <section className="login-card">
        <div className="login-story">
          <span className="eyebrow">YOUR NEXT CHAPTER, ONE DAY AT A TIME</span>
          <h1>
            A clear plan.
            <br />A calmer exam season.
          </h1>
          <p>
            Bring your semesters, daily study blocks and past questions together
            in one focused space.
          </p>
          <div className="login-features">
            <span>
              <GraduationCap size={18} />A separate plan for each semester
            </span>
            <span>
              <CalendarCheck2 size={18} />
              Progress that follows your effort
            </span>
            <span>
              <Files size={18} />
              Your own past-paper question bank
            </span>
          </div>
        </div>
        <div className="login-form">
          <span className="eyebrow">WELCOME TO STUDY SPRINT</span>
          <h2>
            Your semester.
            <br />
            Your space.
          </h2>
          <p>
            Sign in with your Google account to open your study planner. Your
            account is created automatically on your first sign-in.
          </p>
          {error && (
            <div className="login-error" role="alert">
              {messages[error] || messages.authentication_failed}
            </div>
          )}
          <a className="google-signin" href="/api/auth/google">
            <span className="google-mark">G</span>Continue with Google
            <ArrowRight size={16} />
          </a>
          <span className="login-privacy">
            <LockKeyhole size={13} />
            Your plans and papers stay in your account.
          </span>
        </div>
      </section>
      <footer className="login-footer">Small steps. Stronger answers.</footer>
    </main>
  );
}
