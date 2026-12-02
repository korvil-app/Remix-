# S.O.K Firestore Security Specification

## 1. Data Invariants
1. Every document under `/users/{userId}` belongs strictly to the authenticated, email-verified user whose `request.auth.uid == userId`.
2. Every Folder, Conversation, Message, Creation, and BlogPost carries an immutable `ownerId == request.auth.uid` matching the path `{userId}`.
3. Every Message belongs to an existing parent Conversation (`exists(/databases/$(database)/documents/users/$(userId)/conversations/$(conversationId))`).
4. Every document ID path variable matches `^[a-zA-Z0-9_\-]+$` with length `1..128`.
5. Timestamps (`createdAt`, `updatedAt`) are strictly bound to `request.time` on creation/update and `createdAt` is immutable after creation.
6. Unbounded arrays are disallowed (`sources` on Message is capped at `<= 15` items).
7. Shadow fields and unknown keys are rejected on both `create` (`hasAll` + `hasOnly`) and `update` (`affectedKeys().hasOnly(...)`).
8. UserProfile editable fields (`displayName`, `bio`, `blogTitle`, `roleLabel`, `websiteUrl`) are strictly bounded in size and type.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read/write to `/users/user1`.
2. Unverified email user (`email_verified: false`) writing `/users/user1`.
3. Cross-tenant read/write: `user2` writing `/users/user1/folders/f1` or `/users/user1/blogPosts/p1`.
4. Identity spoofing: `user1` creating `/users/user1/blogPosts/p1` with `ownerId: "user2"`.
5. Shadow field injection: `user1` creating `/users/user1` with extra field `isAdmin: true`.
6. Path ID poisoning: `user1` creating `/users/user1/folders/bad$id!@#` or 200-char ID.
7. Oversized string DoS: `user1` writing `bio` of 2000 chars into `/users/user1` or `name` of 500 chars into `/users/user1/folders/f1`.
8. Timestamp forgery: `user1` creating `/users/user1/blogPosts/p1` with client-supplied past timestamp instead of `request.time`.
9. Immutable field mutation: `user1` updating `ownerId` or `createdAt` on an existing conversation or blog post.
10. Orphaned message creation: `user1` creating `/users/user1/conversations/nonexistent/messages/m1`.
11. Unbounded array abuse: `user1` creating a message with `sources` array of 50 items or invalid element shape.
12. Cross-tenant list query scraping: `user2` listing `/users/user1/conversations` or `/users/user1/blogPosts`.
