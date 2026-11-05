import type { ReactNode } from 'react'

type ConnectionNoteProps = {
  children: ReactNode
  action?: ReactNode
}

export function ConnectionNote({ children, action }: ConnectionNoteProps) {
  return (
    <div className="connection-note">
      <span className="status-light" />
      <span>{children}</span>
      {action}
    </div>
  )
}
