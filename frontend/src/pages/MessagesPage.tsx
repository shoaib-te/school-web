import { useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { MaterialIcon } from '../components/MaterialIcon'
import { getApiErrorMessage } from '../lib/api'
import { useAppSelector } from '../store/hooks'
import {
  useBackendMutationMutation,
  useBackendQueryQuery,
  type ApiRecord,
} from '../store/api'
import type { UserRole } from '../types/school'

function isRecord(value: unknown): value is ApiRecord {
  return typeof value === 'object' && value !== null && 'id' in value
}

function rowsFrom(value: unknown): ApiRecord[] {
  if (Array.isArray(value)) return value.filter(isRecord)
  if (typeof value === 'object' && value !== null && 'data' in value) {
    const data = (value as { data?: unknown }).data
    return Array.isArray(data) ? data.filter(isRecord) : []
  }
  return []
}

function nestedRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null
    ? value as Record<string, unknown>
    : {}
}

function userName(value: unknown): string {
  const account = nestedRecord(value)
  const user = nestedRecord(account.user)
  return String(user.fullName ?? 'School community member')
}

function lastMessage(row: ApiRecord): string {
  const messages = Array.isArray(row.messages) ? row.messages : []
  const message = nestedRecord(messages[0])
  return String(message.body ?? 'No messages yet')
}

function messageTime(value: unknown): string {
  if (typeof value !== 'string') return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

export function MessagesPage({ role }: { role: UserRole }) {
  const currentUser = useAppSelector((state) => state.auth.user)
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [draft, setDraft] = useState('')
  const [formError, setFormError] = useState('')
  const [mutation, mutationState] = useBackendMutationMutation()
  const { data: conversationData, error } = useBackendQueryQuery(
    { path: '/conversations' },
  )
  const { data: contactData, error: contactError, isLoading: contactsLoading } =
    useBackendQueryQuery(
      {
        path: '/conversations/contacts',
        params: { limit: 100, q: search.trim() || undefined },
      },
    )
  const conversations = useMemo(() => rowsFrom(conversationData), [conversationData])
  const conversationContacts = conversations.map((conversation) => {
    const firstParticipant = nestedRecord(conversation.firstParticipant)
    const secondParticipant = nestedRecord(conversation.secondParticipant)
    const isDirectConversation = Boolean(firstParticipant.id || secondParticipant.id)
    const counterpart = isDirectConversation
      ? String(firstParticipant.id) === currentUser?.id
        ? firstParticipant
        : secondParticipant
      : nestedRecord(role === 'Teacher' ? conversation.parent : conversation.teacher)
    const legacyUser = nestedRecord(counterpart.user)
    const name = String(counterpart.fullName ?? userName(counterpart))
    return {
      conversationId: conversation.id,
      userId: String(isDirectConversation ? counterpart.id : legacyUser.id ?? ''),
      name,
      email: String(counterpart.email ?? legacyUser.email ?? ''),
      role: String(counterpart.role ?? legacyUser.role ?? (role === 'Teacher' ? 'parent' : 'teacher')),
      preview: lastMessage(conversation),
      time: messageTime(
        nestedRecord(
          Array.isArray(conversation.messages) ? conversation.messages[0] : undefined,
        ).sentAt,
      ),
    }
  })
  const allUsers = rowsFrom(contactData)
  const contacts = allUsers.map((user) => {
    const thread = conversationContacts.find((conversation) => conversation.userId === user.id)
    return {
      userId: user.id,
      name: String(user.fullName ?? 'School community member'),
      email: String(user.email ?? ''),
      role: String(user.role ?? ''),
      preview: thread?.preview ?? 'No messages yet',
      time: thread?.time ?? '',
      conversationId: thread?.conversationId,
    }
  })
  const selectedConversationId = searchParams.get('conversationId')
    ?? conversationContacts.find((conversation) =>
      conversation.name === searchParams.get('recipient'),
    )?.conversationId
  const selectedConversation = conversations.find(
    (conversation) => conversation.id === selectedConversationId,
  )
  const selectedContact = contacts.find((contact) =>
    contact.conversationId === selectedConversationId,
  )
  const selectedContactRole = selectedContact?.role
    ? `${selectedContact.role[0].toUpperCase()}${selectedContact.role.slice(1)}`
    : 'School community member'
  const { data: messageData, error: messageError, isLoading: messagesLoading } =
    useBackendQueryQuery(
      { path: `/conversations/${selectedConversationId}/messages` },
      { skip: !selectedConversationId },
    )
  const messages = rowsFrom(messageData).reverse()
  const filteredContacts = contacts

  const sendMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const body = draft.trim()
    if (!selectedConversationId || !body) return
    setFormError('')
    try {
      await mutation({
        path: `/conversations/${selectedConversationId}/messages`,
        method: 'POST',
        body: { body },
      }).unwrap()
      setDraft('')
    } catch (sendError) {
      setFormError(getApiErrorMessage(sendError))
    }
  }

  const markRead = async () => {
    if (!selectedConversationId) return
    setFormError('')
    try {
      await mutation({
        path: `/conversations/${selectedConversationId}/read`,
        method: 'PATCH',
      }).unwrap()
    } catch (readError) {
      setFormError(getApiErrorMessage(readError))
    }
  }

  const openConversation = (id: string) => {
    setFormError('')
    setDraft('')
    setSearchParams({ conversationId: id })
  }

  const openUserConversation = async (recipientId: string, conversationId?: string) => {
    if (conversationId) {
      openConversation(conversationId)
      return
    }
    setFormError('')
    try {
      const created = await mutation({
        path: '/conversations',
        method: 'POST',
        body: { recipientId },
      }).unwrap()
      if (typeof created === 'object' && created !== null && 'id' in created) {
        openConversation(String(created.id))
      }
    } catch (createError) {
      setFormError(getApiErrorMessage(createError))
    }
  }

  const initials = (name: string) =>
    name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()

  return (
    <section className="overflow-hidden rounded-2xl border border-[#e5e9df] bg-white shadow-sm">
      <div className="grid h-[min(72vh,760px)] min-h-130 grid-cols-1 md:grid-cols-[300px_minmax(0,1fr)]">
        <aside className={`min-h-0 flex-col border-r border-[#e9ede5] ${selectedContact ? 'hidden md:flex' : 'flex'}`}>
          <div className="border-b border-[#edf0e9] px-4 py-4">
            <h1 className="font-display text-xl font-semibold text-[#202924]">Messages</h1>
            <p className="mt-1 text-[10px] text-[#89948a]">All school users</p>
          </div>
          <div className="border-b border-[#edf0e9] px-4 py-3">
            <p className="text-xs font-semibold text-[#35463a]">
              {currentUser?.fullName ?? currentUser?.email ?? role}
            </p>
            <p className="mt-1 text-[10px] text-[#89948a]">{role}</p>
          </div>
          <label className="mx-3 mt-3">
            <span className="sr-only">Search users</span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search users by name or email"
              className="w-full rounded-lg bg-[#f3f5f0] px-3 py-2.5 text-xs outline-none focus:ring-1 focus:ring-[#9db18f]"
            />
          </label>
          <div className="min-h-0 flex-1 overflow-y-auto py-2">
            {formError && <p role="alert" className="px-4 py-2 text-xs text-red-700">{formError}</p>}
            {contactsLoading ? (
              <p className="px-4 py-5 text-xs text-[#89948a]">Loading school users…</p>
            ) : contactError ? (
              <p role="alert" className="px-4 py-5 text-xs text-red-700">{getApiErrorMessage(contactError)}</p>
            ) : error ? (
              <p role="alert" className="px-4 py-5 text-xs text-red-700">{getApiErrorMessage(error)}</p>
            ) : filteredContacts.length ? (
              filteredContacts.map((contact) => (
                <button
                  key={contact.userId}
                  type="button"
                  onClick={() => void openUserConversation(contact.userId, contact.conversationId)}
                  aria-current={contact.conversationId === selectedConversationId ? 'true' : undefined}
                  className={`flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-[#f6f8f3] ${contact.conversationId === selectedConversationId ? 'bg-[#edf2e8]' : ''}`}
                >
                  <span className="avatar size-10! border-0! bg-[#f3a077] text-[11px] text-[#202924]">
                    {initials(contact.name)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-semibold text-[#35463a]">{contact.name}</span>
                    <span className="mt-1 block truncate text-[10px] capitalize text-[#89948a]">
                      {contact.conversationId ? contact.preview : contact.role}
                    </span>
                  </span>
                  <span className="text-[9px] text-[#9aa39a]">{contact.time}</span>
                </button>
              ))
            ) : (
              <p className="px-4 py-5 text-xs leading-5 text-[#89948a]">
                {search ? `No users match “${search}”.` : 'No other school users are available.'}
              </p>
            )}
          </div>
          <p className="border-t border-[#edf0e9] px-4 py-3 text-[9px] leading-4 text-[#929d93]">
            Messages are stored by the school server.
          </p>
        </aside>

        <section className={`min-h-0 flex-col bg-[#f5f7f2] ${selectedContact ? 'flex' : 'hidden md:flex'}`}>
          {selectedContact && selectedConversation ? (
            <>
              <header className="flex items-center gap-3 border-b border-[#e9ede5] bg-white px-4 py-3">
                <button
                  type="button"
                  onClick={() => setSearchParams({})}
                  className="flex size-9 items-center justify-center rounded-full text-[#647267] hover:bg-[#f1f4ed] md:hidden"
                  aria-label="Back to conversations"
                >
                  <MaterialIcon>arrow_back</MaterialIcon>
                </button>
                <span className="avatar size-10! border-0! bg-[#f3a077] text-[11px] text-[#202924]">
                  {initials(selectedContact.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-sm font-semibold text-[#35463a]">{selectedContact.name}</h2>
                  <p className="mt-0.5 text-[10px] capitalize text-[#89948a]">{selectedContactRole}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void markRead()}
                  disabled={mutationState.isLoading}
                  className="rounded-lg border border-[#e5e9df] bg-white px-3 py-2 text-[10px] font-semibold text-[#647267] hover:bg-[#f1f4ed] disabled:opacity-50"
                >
                  Mark read
                </button>
              </header>
              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-4 sm:px-6 sm:py-6">
                {messagesLoading ? (
                  <p className="text-center text-xs text-[#89948a]">Loading messages…</p>
                ) : messageError ? (
                  <p role="alert" className="text-center text-xs text-red-700">{getApiErrorMessage(messageError)}</p>
                ) : messages.length ? (
                  messages.map((message) => {
                    const sender = nestedRecord(message.sender)
                    const outgoing = message.senderUserId === currentUser?.id || sender.id === currentUser?.id
                    return (
                      <div key={message.id} className={`flex ${outgoing ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-5 shadow-sm ${outgoing ? 'rounded-tr-sm bg-[#dce9d3] text-[#34483b]' : 'rounded-tl-sm bg-white text-[#4f5d52]'}`}>
                          <p className="whitespace-pre-wrap wrap-break-word">{String(message.body ?? '')}</p>
                          <span className="mt-1 block text-right text-[9px] text-[#8b968b]">
                            {messageTime(message.sentAt)}
                          </span>
                        </div>
                      </div>
                    )
                  })
                ) : (
                  <p className="mx-auto mt-8 w-fit rounded-xl bg-white px-4 py-3 text-xs text-[#788479] shadow-sm">
                    No messages in this conversation yet.
                  </p>
                )}
              </div>
              <form onSubmit={sendMessage} className="flex items-center gap-2 border-t border-[#e9ede5] bg-white px-3 py-3 sm:px-5">
                <label htmlFor="message-draft" className="sr-only">Write a message</label>
                <input
                  id="message-draft"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="Type a message"
                  className="min-w-0 flex-1 rounded-full bg-[#f3f5f0] px-4 py-3 text-xs outline-none focus:ring-1 focus:ring-[#9db18f]"
                />
                <button
                  type="submit"
                  disabled={!draft.trim() || mutationState.isLoading}
                  aria-label="Send message"
                  className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#202924] text-white transition hover:bg-[#3d6052] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <MaterialIcon className="text-[19px]">send</MaterialIcon>
                </button>
                {formError && <p role="alert" className="sr-only">{formError}</p>}
              </form>
              {formError && <p role="alert" className="bg-white px-4 pb-3 text-xs text-red-700">{formError}</p>}
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
              <span className="flex size-16 items-center justify-center rounded-full bg-[#e6ecdf] text-[#55705a]">
                <MaterialIcon className="text-3xl">forum</MaterialIcon>
              </span>
              <h2 className="mt-5 font-display text-2xl font-semibold text-[#35463a]">Your school conversations</h2>
              <p className="mt-2 max-w-sm text-xs leading-5 text-[#89948a]">
                Select a conversation or start a new one with anyone in the school community.
              </p>
            </div>
          )}
        </section>
      </div>
    </section>
  )
}
