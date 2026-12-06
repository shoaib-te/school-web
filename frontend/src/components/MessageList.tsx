import { useMemo } from 'react'
import { getApiErrorMessage } from '../lib/api'
import { recordFrom, rowsFrom } from '../lib/backendData'
import { useBackendQueryQuery, useCurrentUserQuery } from '../store/api'
import { Panel } from './Panel'

export function MessageList({ onSelect }: { onSelect?: (name: string) => void }) {
  const { data: user } = useCurrentUserQuery()
  const { data, error, isLoading } = useBackendQueryQuery({ path: '/conversations' })
  const conversations = useMemo(() => rowsFrom(data), [data])
  const messages = conversations.map((item) => {
    const conversation = recordFrom(item)
    const firstParticipant = recordFrom(conversation.firstParticipant)
    const secondParticipant = recordFrom(conversation.secondParticipant)
    const directParticipant = firstParticipant.id || secondParticipant.id
      ? String(firstParticipant.id) === user?.id
        ? secondParticipant
        : firstParticipant
      : null
    const counterpart = directParticipant
      ?? recordFrom(user?.role === 'teacher' ? conversation.parent : conversation.teacher)
    const counterpartUser = directParticipant ?? recordFrom(counterpart.user)
    const firstMessage = recordFrom(Array.isArray(conversation.messages) ? conversation.messages[0] : undefined)
    const name = String(counterpartUser.fullName ?? 'School community member')
    return {
      id: item.id,
      name,
      text: String(firstMessage.body ?? 'No messages yet'),
      date: typeof firstMessage.sentAt === 'string' ? new Date(firstMessage.sentAt) : null,
    }
  })

  return (
    <Panel title="Recent messages" subtitle="Conversations from the backend">
      {isLoading && <p className="py-6 text-center text-xs text-[#879186]">Loading conversations…</p>}
      {error && <p role="alert" className="py-4 text-xs text-red-700">{getApiErrorMessage(error)}</p>}
      <div className="divide-y divide-[#edf0e9]">
        {!isLoading && messages.map((message) => (
          <button
            type="button"
            key={message.id}
            onClick={() => onSelect?.(message.name)}
            className="flex w-full gap-3 py-3 text-left first:pt-0 last:pb-0"
          >
            <span className="avatar !size-9 !border-0 bg-[#e9d9ed] text-[10px]">
              {message.name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-semibold text-[#35463a]">{message.name}</span>
              <span className="mt-1 block text-[11px] leading-5 text-[#788479]">{message.text}</span>
            </span>
            <span className="shrink-0 text-[10px] text-[#99a199]">
              {message.date && !Number.isNaN(message.date.getTime())
                ? message.date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
                : ''}
            </span>
          </button>
        ))}
        {!isLoading && !error && messages.length === 0 && <p className="py-6 text-center text-xs text-[#879186]">No conversations yet.</p>}
      </div>
      {onSelect && <p className="mt-2 text-[10px] text-[#95a095]">Select a conversation to open messages.</p>}
    </Panel>
  )
}
