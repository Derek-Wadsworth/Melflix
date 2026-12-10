import { useAuth } from '../auth/AuthContext'

export function HomePage() {
  const { session } = useAuth()

  return (
    <section className="mx-auto flex max-w-3xl flex-col gap-3 px-6 py-16 text-left">
      <h1 className="font-[family-name:var(--font-display)] text-4xl text-[var(--text-strong)]">
        Welcome back, {session?.userName}
      </h1>
      <p className="max-w-xl text-[var(--muted)]">
        Your library rows will live here in Milestone 2. For now, a refresh should keep you
        signed in.
      </p>
    </section>
  )
}
