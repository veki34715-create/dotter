# Component specs: dotter

Button
  variants  primary (bg accent, text on-accent), secondary (surface-2), ghost, icon-only
  sizes     sm 32px, md 40px, lg 48px; play button 56px circle
  states    default, hover (brightness), active, focus-visible (2px accent-2 ring), disabled, loading (label kept)
  tokens    radius pill for icon/play, md for form buttons; font sm/600
  a11y      real <button>, aria-label on icon-only, keyboard reachable
  used on   all

TrackCard (card + row variants)
  variants  card (cover art, title, artist, hover play overlay), row (rank, title, artist, plays, like, duration)
  states    default, hover, playing (accent bars animation + accent title), focused
  tokens    bg surface, radius lg (card), cover art is a generated gradient + initials (no external images)
  a11y      whole-card play via real button; track title button opens track page
  used on   S01, S02, S03, S08

PlayerBar
  variants  bar (always visible), queue drawer, lyrics panel
  states    paused, playing, buffering (spinner on play), ended, queue empty
  tokens    bg surface with top border, height 88px desktop / stacked mobile
  a11y      sliders are native <input type=range> with aria-labels; transport buttons labelled
  used on   S10 everywhere

SeekBar / VolumeSlider
  variants  range input styled with accent fill via background gradient
  states    default, dragging, keyboard (arrow keys adjust)
  used on   S10

LikeButton / FollowButton / RepostButton
  variants  toggle pill / icon
  states    off (ghost), on (accent fill or accent-2 icon + count)
  a11y      aria-pressed
  used on   S01, S04, S06

SearchInput + Chip
  variants  topbar search; chips for genres/views
  states    idle, focused, typing, no-results message
  used on   S03, S01

UploadDropzone + MetadataForm
  variants  dropzone (dashed border, drag-over accent), form fields title/artist/genre/description/tags/visibility
  states    idle, file chosen (name + size + audio preview), error (file type/size, missing title), publishing (disabled + label), published (toast + link)
  a11y      labelled inputs, error text linked via aria-describedby
  used on   S09

CommentComposer + CommentRow
  variants  composer (input + post), row (author, time, optional at-position chip)
  states    empty (post disabled), posting
  used on   S04

Toast
  variants  success, error
  states    enter, auto-dismiss 3.5s, manual close
  used on   all

EmptyState
  variants  icon + line + optional action button
  used on   S08 (no liked songs, no playlists), S03 (no results), S04 (no comments yet)
