/* programs.js: programs for the machine, in its own instructions. */
(function () {
  'use strict';

  const STACK = `; STACK. Build the tallest tower you can.
; A block slides to and fro. Press a button to drop it.
; Whatever hangs over the edge falls off.
; Three perfect drops in a row make the block grow.

         jump begin           ; first, step over the settings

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

  // The same machine, another list of numbers, another game.
  const TUNNEL = `; TUNNEL. Steer the dot. Do not touch the walls.
; Left and right move it, and the walls come down to meet it.
; Every so often they close in and come faster.

         jump begin           ; first, step over the settings

; ----- change these and the game changes -----

firstgap:  ...##########...   ; the way through, to start with
firstpace: 8                  ; beats between one row and the next
fastest:   4                  ; it gets no faster than this
hurry:     40                 ; rows before it gets harder
closings:  6                  ; how often the walls close in

; ----- a new game -----

begin:   get firstgap
         put gap
         get firstpace
         put pace
         get hurry
         put untilhurry
         get closings
         put closingsleft
         get middle
         put ship
         get 0
         put score
         put lost
         get 255
paint:   put spot             ; two straight walls,
         point spot           ; from the bottom row up
         get firstgap
         xor alldots          ; a wall is wherever the gap is not
         put there
         get spot
         sub 1
         put spot
         sub 239
         jumpzero turn
         get spot
         jump paint

; ----- wait a few beats, and watch the buttons -----

turn:    get pace
         put count
         get 0
         put steer
beat:    wait                 ; there are 60 beats a second
         get buttons
         or steer             ; so that a quick tap still counts
         put steer
         get count
         sub 1
         put count
         jumpzero move
         jump beat

; ----- lift the dot off the screen and move it -----

move:    point 253
         get there
         xor ship
         put there
         get steer
         and 4                ; the left button
         jumpzero noleft
         get ship
         jumpminus noleft     ; it is at the edge already
         left
         put ship
noleft:  get steer
         and 1                ; the right button
         jumpzero scroll
         get ship
         and 1
         jumpzero goright
         jump scroll
goright: get ship
         right
         put ship

; ----- every row takes what the row above it holds -----

scroll:  get 255
next:    put to
         sub 1
         put from
         point from
         get there
         put held
         point to
         get held
         put there
         get from
         sub 240
         jumpzero newrow
         get from
         jump next

; ----- a new row at the top -----

newrow:  get chance           ; a number that leaps about:
         left                 ; five times itself, and a bit more
         left
         add chance
         add 77
         put chance
         left                 ; two of its dots decide,
         and chance           ; so one time in four
         jumpminus bend       ; the tunnel changes its way
         jump drift
bend:    get way
         xor 1
         put way
drift:   get way              ; 0 is right, 1 is left
         jumpzero toright
         get gap
         jumpminus bounce     ; no further, it is at the edge
         left
         put gap
         jump wall
toright: get gap
         and 1
         jumpzero slide
bounce:  get way
         xor 1
         put way
         jump wall
slide:   get gap
         right
         put gap
wall:    point 240
         get gap
         xor alldots
         put there

; ----- did the dot meet a wall? -----

         get score
         add 1
         put score
         point 253
         get there
         and ship
         jumpzero safe
         jump crash
safe:    get there
         or ship
         put there

; ----- harder, now and then -----

         get untilhurry
         sub 1
         put untilhurry
         jumpzero harder
         jump turn
harder:  get hurry
         put untilhurry
         get closingsleft
         jumpzero faster
         sub 1
         put closingsleft
         get gap              ; keep only the dots that have
         left                 ; a neighbour on their right
         and gap
         put gap
faster:  get pace
         sub fastest
         jumpzero turn
         get pace
         sub 1
         put pace
         jump turn

; ----- the end -----

crash:   get 1
         put lost
         get 24
         put count
flash:   put sound            ; a falling note
         point 253
         get there
         xor ship
         put there
         wait
         wait
         wait
         get count
         sub 1
         put count
         jumpzero quiet
         left
         jump flash
quiet:   put sound
letgo:   wait                 ; wait until no button is down,
         get buttons
         jumpzero ready
         jump letgo
ready:   wait                 ; and then until one is
         get buttons
         jumpzero ready
         jump begin

; ----- numbers the program keeps -----

alldots: ################
middle:  .......#........
gap:     0
ship:    0
pace:    0
count:   0
steer:   0
spot:    0
to:      0
from:    0
held:    0
way:     0
chance:  1974
untilhurry:   0
closingsleft: 0
score:   0
lost:    0
`;

  // Step 13. Two lines are missing on purpose.
  const TIMES = `; 6 times 7, by adding

again:   get answer    ; add 6 to the answer
         add six
         put answer

         ; one turn is done. Type a line here:
         
         sub 1         ; turns goes down by 1
         ; and type another line here:
         
         jumpzero done ; no turns left?
         jump again
done:    stop

six:     6
turns:   7
answer:  0
`;
  const TIMES_DONE = TIMES.replace('here:\n         \n         sub', 'here:\n         get turns\n         sub').replace('here:\n         \n         jumpzero', 'here:\n         put turns\n         jumpzero');

  // Step 14
  const SLIDE = `; one dot on row 250, sliding to the right

begin:   get dot
again:   put row 250
         wait
         wait
         wait
         wait
         right
         jumpzero begin
         jump again

dot:     .......#........
`;

  const Programs = { STACK, TUNNEL, TIMES, TIMES_DONE, SLIDE };
  if (typeof window !== 'undefined') window.Programs = Programs;
  if (typeof module !== 'undefined') module.exports = Programs;
})();
