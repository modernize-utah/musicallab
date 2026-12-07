# Phase 23 — Chat

## Outcome

A production member who has opted into chat can open a group channel or a direct message with another member who has also opted in. Members can create their own groups. A minor's conversations are limited to linked guardians and assigned staff while the default minor policy says chat is limited.

## Depends on

- [Phase 19](19-production-people-and-minors.md) and [phase 22](22-announcements.md) for preferences and `assertMayMessage`

## Decisions

- Chat opt-in is `chatOptIn` on the user profile, default false. Announcements do not use this flag. Direct messages and group membership require it. A person can turn it off later. Turning it off hides the composer and blocks new messages to or from them. Existing rows stay.
- A channel belongs to one license. `kind` is `group` or `dm`. A group has a name and many members. A DM has exactly two members and no name. Creating a second DM for the same pair returns the existing channel.
- Any chat-opted-in member of the production may create a group and add other chat-opted-in members of that production. They may not add the whole tenant by omitting the member list.
- Before each message and before each membership add, the service checks both directions with the minor rule. When `chat_limited` is true and either person is under the policy age, both people must be in the allowed set: the minor, their linked guardians, and users assigned `staff` on that license (plus producer admins and the tenant owner, who count as staff for this check). A minor cannot be in a group that also contains a general cast member. The create call fails and names the rule.
- Messages are text in this phase. No file attachments, no threads, no emoji reactions.
- Delivery is request and response. This phase does not add WebSockets. The client refetches the open channel. A later phase can add a socket without changing the tables.
- Staff can read a channel that includes a minor, because they are allowed participants. They cannot read an adults-only DM they are not in.

## Out of scope

- Chat across productions.
- SMS mirroring of chat.
- AI replies.

## Data

Producer-tenant owned, forced row-level security.

`prod_channels`: `id`, `tenant_id`, `license_id`, `kind`, `name` text default empty, `created_by`, `created_at`.

`prod_channel_members`: `id`, `tenant_id`, `channel_id`, `user_id`, `created_at`. Unique `(channel_id, user_id)`.

`prod_chat_messages`: `id`, `tenant_id`, `channel_id`, `author_user_id`, `body`, `created_at`.

Add `chat_opt_in` boolean default false on `user_profiles`.

Add the three tables to `TENANT_TABLES`.

Index messages by `(channel_id, created_at)`.

## Legacy

Do not reuse `project_messages` for chat.

## Build order

### 1. Schema

Test first: a member who is not in the channel cannot list its messages, and producer B cannot read producer A's channels.

### 2. Service

`src/server/productions/chat-service.ts`.

- `setChatOptIn(actor, value)`.
- `createGroup`, `openDm`, `post`, `listMessages`, `listChannels`.
- `canChat(a, b, policy, relationships, staffIds)` is pure and is what create and post both call.
- Empty body fails. Body length limit 4000.

`openDm` requires both users opted in and both assigned to the license.

### 3. API and MCP

| Method | Path | Result |
| --- | --- | --- |
| `PUT` | `/api/v1/me/chat-opt-in` | Body `{ enabled }` |
| `POST` | `/api/v1/productions/:licenseId/channels` | Body `{ kind, name?, memberIds }` |
| `GET` | `/api/v1/productions/:licenseId/channels` | Channels the caller is in |
| `GET`, `POST` | `/api/v1/channels/:channelId/messages` | |

MCP: `chat_open_dm`, `chat_post`, `chat_list_messages`. Posting to a channel the actor is not in returns an error and does not write.

Route test: a minor and a cast peer return 400. A minor and their guardian return 201. A user with `chatOptIn` false returns 400. Producer B receives 404.

### 4. Backend for frontend

The same routes under `/api/bff`. Session required. The profile screen's chat switch calls the opt-in route.

### 5. Interface

`/app/productions/[licenseId]/chat` lists the caller's channels, opens one, and shows a composer when the caller is opted in. A new-group form takes a name and members. A message control on a person starts a DM. When chat is off, the page explains that chat is opt-in and links to the profile switch.

Playwright: two adult members opt in, one opens a DM, the other sees the message after a refetch. A third member who was not added does not see the channel.

## Tests to write first

- `canChat` allows a minor with a guardian and refuses a minor with a cast peer.
- Opt-in is required on both sides of a DM.
- A duplicate DM returns the same channel id.
- A non-member cannot post or list messages.
- Turning opt-in off blocks a new post.
- Producer scope isolates channels.
