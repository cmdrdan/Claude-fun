/* programs.js: programs for the machine, in its own instructions. */
(function () {
  'use strict';

  const STACK = `; STACK. Build the tallest tower you can.
; A block slides to and fro. Press a button to drop it.
; Whatever hangs over the edge falls off.
; Three perfect drops in a row make the block grow.

; ----- change these and the game changes -----

firstblock: .....######.....  ; the block you start with
firstpace:  7                 ; beats between moves
fastest:    2                 ; it gets no faster than this
hurry:      8                 ; blocks between speed-ups
streakgoal: 3                 ; perfect drops needed to grow

; ----- a new game -----

begin:   get firstblock
         put block
         get firstpace
         put pace
         get hurry
         put untilfast
         get 0
         put score
         put streak
         put lost
         get 254              ; the first block slides
         put level            ; just above the floor
         get 255
clear:   put spot             ; clear the screen,
         point spot           ; from the bottom row up
         get 0
         put there
         get spot
         sub 1
         put spot
         sub 239
         jumpzero cleared
         get spot
         jump clear
cleared: point 255
         get floor
         put there

; ----- a new block, at the left or the right edge -----

fresh:   get way              ; 0 is right, 1 is left
         jumpzero atleft
atright: get block
         and 1                ; is the rightmost dot on?
         jumpzero nudge
         jump show
nudge:   get block
         right
         put block
         jump atright
atleft:  get block
edge:    jumpminus ready      ; the leftmost dot is on
         left
         jump edge
ready:   put block

; ----- show the block, then wait a few beats -----

show:    point level
         get block
         put there
         get pace
         put count
beat:    wait                 ; there are 60 beats a second
         get buttons
         jumpzero letgo
         get held             ; was it down before?
         jumpzero drop        ; no, so this is a new press
         jump tock
letgo:   put held             ; the hand is 0 here
tock:    get count
         sub 1
         put count
         jumpzero move
         jump beat

; ----- move the block one place -----

move:    put sound            ; the hand is 0: silence
         get way
         jumpzero goright
         get block
         jumpminus turnr      ; it is at the left edge
         left
         put block
         jump show
turnr:   get 0
         put way
         jump show
goright: get block
         and 1
         jumpzero roomr
         get 1                ; it is at the right edge
         put way
         jump show
roomr:   get block
         right
         put block
         jump show

; ----- drop it -----

drop:    get 1
         put held
         get level
         add 1
         put spot
         point spot           ; the row below
         get there
         and block            ; the rule of the game:
         put kept             ; keep dots with a dot below
         get block
         sub kept
         put loose            ; the rest hangs over
         point level
         get kept
         put there
         put block
         jumpzero missed
         get loose
         jumpzero perfect
         get 0
         put streak
         get 40               ; a low note
         put sound
         jump fall
missed:  get 1
         put lost
         get 20               ; a very low note
         put sound

; ----- the loose piece falls behind the tower -----

fall:    point spot
         get there
         put saved
         or loose
         put there
         wait
         wait
         get saved
         put there
         get spot
         sub 255
         jumpzero landed
         get spot
         add 1
         put spot
         jump fall
landed:  get lost
         jumpzero built

; ----- the game is over: wait for a new press -----

over:    wait
         get buttons
         jumpzero idle
         get held
         jumpzero again
         jump over
again:   get 1
         put held
         jump begin
idle:    put held
         put sound
         jump over

; ----- a perfect drop -----

perfect: get streak
         left
         left
         left
         add 80               ; higher with every one
         put sound
         get streak
         add 1
         put streak
         sub streakgoal
         jumpzero grow
         jump built
grow:    put streak
         get block
         right
         or block             ; one dot wider
         put block
         put there            ; still aimed at its row

; ----- count it, and speed up now and then -----

built:   get score
         add 1
         put score
         point 240            ; the top row shows the score
         put there            ; in twos
         get untilfast
         sub 1
         put untilfast
         jumpzero faster
         jump climb
faster:  get hurry
         put untilfast
         get pace
         sub fastest
         jumpzero climb
         get pace
         sub 1
         put pace

; ----- go up a row, or slide the tower down one -----

climb:   get level
         sub 244
         jumpzero slide
         get level
         sub 1
         put level
         jump fresh
slide:   get 254
down:    put spot
         point spot
         get there
         put saved
         get spot
         add 1
         put count
         point count
         get saved
         put there
         get spot
         sub 1
         put count
         sub 243
         jumpzero fresh
         get count
         jump down

; ----- what the program remembers -----

block:     0    ; the sliding block
way:       0    ; which way it is going
level:     0    ; the row it slides on
pace:      0    ; beats between moves
count:     0    ; beats left until the next move
held:      0    ; 1 while a button stays down
kept:      0    ; the part that landed
loose:     0    ; the part that did not
spot:      0    ; a row of the screen
saved:     0    ; what was there before
score:     0    ; blocks built
streak:    0    ; perfect drops in a row
untilfast: 0    ; blocks until it speeds up
lost:      0    ; 1 when the game is over
floor:     ################
`;

  const Programs = { STACK };
  if (typeof window !== 'undefined') window.Programs = Programs;
  if (typeof module !== 'undefined') module.exports = Programs;
})();
