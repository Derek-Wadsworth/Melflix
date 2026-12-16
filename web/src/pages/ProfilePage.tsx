import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { useAvatar } from '../auth/AvatarContext'
import { UserAvatar } from '../components/UserAvatar'
import { AvatarArt } from '../components/avatars/AvatarArt'
import {
  AVATAR_CATEGORIES,
  avatarsInCategory,
  getAvatarById,
} from '../lib/avatars'
import { pageTitle, primaryButton, sectionTitle, translucentButton } from '../lib/styles'

export function ProfilePage() {
  const { session } = useAuth()
  const { avatarId, setSavedAvatarId } = useAvatar()
  const navigate = useNavigate()
  const [draftId, setDraftId] = useState(avatarId)

  useEffect(() => {
    setDraftId(avatarId)
  }, [avatarId])

  const draft = getAvatarById(draftId)
  const dirty = draftId !== avatarId

  function save() {
    setSavedAvatarId(draftId)
    navigate(-1)
  }

  return (
    <div className="page page-x pb-24">
      <h1 className={pageTitle}>My Profile</h1>
      <p className="m-0 mt-2 text-sm text-[var(--muted)]">
        Choose an avatar for {session?.userName ?? 'your account'}. Changes apply after you save.
      </p>

      <div className="mt-10 flex flex-col items-center gap-4">
        <UserAvatar avatarId={draftId} size="xl" alt={draft.name} className="shadow-lg shadow-black/40" />
        <p className="m-0 text-lg font-semibold text-white">{draft.name}</p>
      </div>

      <div className="mt-12 flex flex-col gap-12">
        {AVATAR_CATEGORIES.length === 0 ? (
          <p className="m-0 text-sm text-[var(--muted)]">
            No avatar folders found. Add image files to{' '}
            <code className="text-white">web/public/avatars/pokemon/</code>, then refresh.
          </p>
        ) : null}
        {AVATAR_CATEGORIES.map((category) => {
          const items = avatarsInCategory(category.id)
          return (
            <section key={category.id}>
              <h2 className={sectionTitle}>{category.name}</h2>
              <p className="m-0 mt-1 text-sm text-[var(--muted)]">{category.description}</p>
              <ul className="m-0 mt-5 grid list-none grid-cols-3 gap-3 p-0 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
                {items.map((avatar) => {
                  const selected = draftId === avatar.id
                  return (
                    <li key={avatar.id}>
                      <button
                        type="button"
                        onClick={() => setDraftId(avatar.id)}
                        aria-pressed={selected}
                        aria-label={`Select ${avatar.name}`}
                        className={`group aspect-square w-full overflow-hidden rounded-full border-2 p-0 transition-[border-color,transform] duration-200 focus-visible:outline-offset-2 ${
                          selected
                            ? 'border-white scale-[1.03]'
                            : 'border-transparent hover:border-white/50'
                        }`}
                      >
                        <AvatarArt
                          avatar={avatar}
                          className="aspect-square h-auto w-full transition-transform duration-200 group-hover:scale-105"
                        />
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-[color-mix(in_srgb,var(--bg)_92%,transparent)] px-[var(--page-x)] py-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-md md:static md:mt-12 md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none">
        <div className="mx-auto flex max-w-lg gap-3 md:mx-0">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className={`${translucentButton} h-11 flex-1 px-5 text-sm`}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={save}
            disabled={!dirty}
            className={`${primaryButton} h-11 flex-1 px-5 text-sm`}
          >
            Save
          </button>
        </div>
      </div>
    </div>
  )
}
