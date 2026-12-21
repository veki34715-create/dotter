# Recon map: combined music streaming + artist platform (web)

Scope: the core loop of combined streaming services — discover music, play it
instantly in a persistent player, save it to a library/playlists, hear new
releases — plus the creator loop: upload your own track and publish it with no
label, no gatekeeper and no ads.
For: listeners who want one open, ad-free home for listening and uploading.
Date: 2026-12-21

Method note: clean-room. Features and UX patterns only, from public-facing
knowledge of how such services behave (help/marketing entry points below) and
the user's brief ("no ads, 100% open source, combined listening + uploads").
No accounts were accessed, no pages scraped, no private APIs, bundles or
network calls inspected, and nothing owned by any existing service (catalogue,
code, logos, artwork, copy) is taken.

## Sources

| # | source | URL | notes |
| --- | --- | --- | --- |
| 1 | public product site (streaming) | https://open.spotify.com/ | web player shape: sidebar nav, home rows, persistent player |
| 2 | public product site (creator) | https://soundcloud.com/ | upload-first model, track pages, comments, artist profiles |
| 3 | public product site (premium listening) | https://www.apple.com/apple-music/ | albums/releases, lyrics emphasis, lossless positioning |
| 4 | user brief | (this chat, 2026-12-21) | no ads, 100% open source, combine all three, better |

## Core loop

Hear something new in under two taps, keep it forever in your library, and
publish your own sound just as easily — with no ads interrupting any of it.

## Screens

| ID | screen | route / how to reach | purpose | key components | states seen |
| --- | --- | --- | --- | --- | --- |
| S01 | Home / discover | `/` | start listening fast | hero mix, rows of cards, quick picks | filled, empty library |
| S02 | Charts & trending | nav → Charts | what is hot now | ranked track list, play counts | filled |
| S03 | Search results | topbar search | find tracks/artists/playlists | search input, filter chips, result lists | typing, no-results, results |
| S04 | Track page | click a track | everything about one track | cover, stats, like/repost, lyrics, comments | filled, no comments |
| S05 | Album page | click an album | play a release in order | album header, tracklist | filled |
| S06 | Artist page | click an artist | an artist's whole catalogue | header, follow btn, top tracks, releases | filled, no releases |
| S07 | Playlist page | click a playlist / new playlist | a saved sequence | playlist header, editable tracklist, play/shuffle | empty, filled |
| S08 | Library | nav → Library | liked songs, history, your playlists | tabs, liked list, playlist list | empty, filled |
| S09 | Upload / publish | nav → Upload | publish your own track | file picker/dropzone, metadata form, preview | idle, selected, uploading, error, published |
| S10 | Player + queue + lyrics | persistent bar, all screens | playback control | transport, seek, volume, queue drawer, lyrics panel | paused, playing, buffering, queue empty |

## Flows

```
F01 Play something from Home
    S01 card/row -> S10 player starts
    happy path clicks: 1
    edge: track fails to load, queue empty at end of list

F02 Search and play
    topbar -> S03 -> click result -> S10
    happy path clicks: 3
    edge: no results, typo'd query, very long query

F03 Like a track, find it later
    S01/S04 like button -> S08 Liked tab
    happy path clicks: 2 (like), then Library tab
    edge: unlike removes it, empty liked state

F04 Build a playlist
    S08/S07 new playlist -> add tracks from rows -> play playlist on S07
    happy path clicks: create (2), add (1 per track)
    edge: playlist with no tracks, duplicate adds

F05 Upload and publish your own track
    S09 pick file -> metadata -> preview -> Publish -> appears on S01/S06
    happy path clicks: ~6
    edge: wrong file type, file too large, missing title, very long title

F06 Comment on a track
    S04 comment box -> comment appears with track time + author
    happy path clicks: 3
    edge: empty comment, long comment

F07 Follow an artist and browse their releases
    S04/S03 artist link -> S06 -> Follow -> play a release
    happy path clicks: 3
    edge: artist with one track, unfollow

F08 Radio from a track
    S04/S10 "Start radio" -> queue of same-genre tracks -> S10
    happy path clicks: 2
    edge: genre with a single track
```

## Components

| component | variants | states | used on |
| --- | --- | --- | --- |
| Button | primary, secondary, ghost, icon | default, hover, focus-visible, disabled, loading | all |
| TrackCard | card, row | default, hover (play overlay), playing (animated bars) | S01, S02, S08 |
| PlayerBar | bar, queue drawer, lyrics panel | paused, playing, buffering, ended | S10 |
| SeekBar / VolumeSlider | slider | default, dragging, keyboard adjustable | S10 |
| LikeButton / FollowButton / RepostButton | toggle | on, off | S01, S04, S06 |
| SearchInput | topbar | idle, focused, typing, cleared | S03 |
| Chip | filter, genre | selected, unselected | S01, S03 |
| UploadDropzone + MetadataForm | form | idle, file chosen, error, publishing | S09 |
| CommentComposer + CommentRow | thread | empty, posting | S04 |
| Toast | success, error | entering, auto-dismiss | all |
| SkeletonRow | loading placeholder | — | S01, S03, S08 |

## Inferred data model

```
User        id, display_name, created_at
            evidence: uploaded-by lines, comment authors (S04, S09)
            confidence: high (shape), medium (auth details — out of MVP scope)
Track       id, title, artist_id, album_id?, genre, description, tags,
            audio_path, cover_hue, duration_sec, plays, likes, reposts,
            visibility (public|private), lyrics (nullable), created_at
            evidence: S01 cards, S04 stats/form fields, S09 form
            confidence: high
Artist      id, name, bio, followers, created_at
            evidence: S06 header, follow button
            confidence: high
Album       id, title, artist_id, cover_hue, release_date
            evidence: S05 tracklists, new-releases rows
            confidence: high
Playlist    id, name, description, owner, cover_hue, created_at
            evidence: S07, S08
            confidence: high
PlaylistItem playlist_id, track_id, position
            evidence: S07 ordering/shuffle
            confidence: high
Like        user_id, track_id, created_at   evidence: S08 Liked tab   confidence: high
PlayEvent   track_id, played_at             evidence: play counts   confidence: medium
Comment     id, track_id, author, body, at_sec?, created_at
            evidence: S04 comment thread   confidence: high
```

Relationships: Artist 1-n Track, Artist 1-n Album, Album 1-n Track,
User 1-n Playlist, Playlist n-m Track (via PlaylistItem), User n-m Track (Like),
Track 1-n Comment.

## Feature matrix

See `features.csv`. Must: 14, should: 8, could: 6, skip: 3 (plus 2 added trust rows).

## Out of scope (cannot or should not be cloned)

- The licensed major-label catalogues, recordings, artwork and lyrics of any
  existing service — `skip`. dotter launches with original, generated demo
  audio and whatever users upload on their own instance.
- Advertising insertion / ad-supported tiers — `skip` by design (the brief:
  no ads, ever). This removes a whole revenue pattern on purpose.
- The existing services' brands, logos, names, colours and copy — never taken;
  `/replica-brand` gives dotter its own (see `replica/brand.md`).
- Their user graphs/networks and private APIs — `skip` (a network cannot be
  cloned; an open instance grows its own).
- Real-money artist payouts and label licensing — post-MVP; needs the user's
  own payment accounts and rights paperwork (see `replica/backend.md`).

## Size

Screens 10, flows 8, entities 9. Hard parts: audio playback/queueing in the
browser, file upload handling + safe serving, play-count integrity, search.
Size: M for a working single-instance MVP (this build); L/XL for a hosted
multi-user service with accounts, payouts and mobile apps (roadmap in
`replica/deploy.md`).

Next: `/replica-architect`.
