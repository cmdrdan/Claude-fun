/* steps.js: the words, step by step. A step is a list of things in order: text, a board to wire
   (task), or one of the special panels in panels.js. */
(function () {
  'use strict';
  const STEPS = [
    {
      title: 'A switch worked by electricity',
      items: [
        { p: 'A light switch joins two ends of a wire when a finger pushes it. The electric switch on this board has no place for a finger. It has a third wire instead, called the control. When the control is on, the two contacts join. When it is off, they part.' },
        { task: 'switch', ask: 'Light the lamp by way of the electric switch. To join two spring terminals, drag from one to the other.' },
        { after: 'The button never feeds the lamp. It only tells the switch what to do. So one wire can work another, and that is the only clever part in the whole kit. Everything after this is more of them.' },
        { after: 'Early computers closed such contacts with magnets. Today a transistor does the same job with no moving parts, and billions of them fit on a fingernail.' }]
    },
    {
      title: 'Two switches, one rule',
      items: [
        { p: 'The + and the − are the two ends of a battery. A wire joined to + is on. A wire joined to − is off. From now on we write on as 1 and off as 0.' },
        { p: 'The zigzag is a weak link to +. Left alone, it holds the lamp’s wire on. But a plain path to − is stronger. When one is complete, it wins, and the lamp’s wire goes off.' },
        { task: 'nand', ask: 'Wire the board so that the lamp goes off only when both buttons are on.' },
        { after: 'This is a NAND gate. A gate is a part whose output depends only on its inputs. NAND is short for “not and”: the output is off when {a} and {b} are both on, and on the rest of the time. You will never need another kind of part.' }]
    },
    {
      title: 'Every other gate from NAND',
      items: [
        { p: 'Three more gates are so useful that they have names of their own. Each one can be made from NANDs. What you finish here goes into your drawer, and later boards use it just as you wired it.' },
        { p: 'The red shape on the board is the NAND you just made. Its inputs are on top and its output is below. One terminal can hold several wires.' },
        { task: 'not', ask: 'NOT: the lamp says the opposite of the button.' },
        { task: 'and', ask: 'AND: the lamp is on only when both buttons are on.' },
        { task: 'or', ask: 'OR: the lamp is on when at least one button is on.' },
        { after: 'NOT took one NAND, AND took two and OR took three. Look closely at the parts on the boards from here on: the small gates inside them are yours, and they are working.' }]
    },
    {
      title: 'Counting with two digits',
      items: [
        { p: 'Ten fingers gave us ten digits, 0 to 9. When they run out, we start a new column, worth ten times the one to its right.' },
        { p: 'A wire has only two states, so it gives us two digits, 0 and 1. The idea stays the same. When the digits run out we start a new column, now worth twice the one to its right.' },
        { panel: 'count' },
        { after: 'Eight digits reach 255. Our computer uses sixteen, which reach 65,535. To count further you only need more wires.' }]
    },
    {
      title: 'Adding two digits',
      items: [
        { p: 'With two digits there are only four sums to learn: 0 + 0 = 0, 0 + 1 = 1, 1 + 0 = 1, and 1 + 1 = 2, which we now write as 10. So the answer needs two lamps: the sum in this column, and a carry for the next column.' },
        { p: 'The carry is on when both digits are on. You have a gate for that. The sum is on when exactly one of them is on. You have no gate for that yet.' },
        { task: 'xor', ask: 'Make the missing gate. It is called XOR, and its lamp is on when exactly one button is on.' },
        { task: 'half', ask: 'Now put AND and XOR together, so that the board adds {a} and {b}.' },
        { after: 'This is a half adder. It is called half because it cannot take in a carry from the column before. The next step mends that.' },
        { task: 'xor4', ask: 'If you like puzzles: your XOR holds six NANDs. It can be done with four.' }]
    },
    {
      title: 'Adding three digits',
      items: [
        { p: 'When you add on paper, the first column has two digits to add. Every column after it can have three: one from each number, and the carry from the column to its right.' },
        { p: 'Three digits add up to 3 at most, which is 11 in twos. So a sum and a carry are still enough for the answer.' },
        { task: 'full', ask: 'Add three digits, using two half adders and an OR.' },
        { after: 'This is a full adder. It can do any one column of any sum.' }]
    },
    {
      title: 'Whole numbers: add and take away',
      items: [
        { p: 'Put four full adders side by side, one for each column. The carry from each belongs in the column to its left, as it does on paper.' },
        { task: 'add4', ask: 'Pass the carries along, so that the board adds two numbers from 0 to 15.' },
        { p: 'Now for taking away. Picture a wheel with the numbers 0 to 15 round its rim. Start at 7 and turn it back 3, and you reach 4. Turn it forward 13 instead, and you also reach 4, because 16 steps bring you back to where you began.' },
        { p: 'And 13 is easy to get from 3. In twos, 3 is 0011. Flip every digit to get 1100, which is 12. Add one: 13. This works for any number, since a number and its flipped self always add up to 1111, one short of the full 16.' },
        { task: 'sub4', ask: 'Make one button turn adding into taking away. It has to flip every digit of {b}, and add one.' },
        { after: 'There are no numbers below 0 on this wheel. So 7 − 9 goes round and stops at 14.' },
        { after: 'Flip and add one: that is how nearly every computer takes away. Ours does it with sixteen digits, wired the same way.' }]
    },
    {
      title: 'A loop that remembers',
      items: [
        { p: 'So far every board forgets. Turn the buttons off and the lamps go back. To remember, a wire has to hold itself on.' },
        { task: 'loop', ask: 'Wire the OR so that one press of the button turns the lamp on for good.' },
        { p: 'That loop can remember but it cannot forget, unless you pull out a wire. A useful one has two inputs: data, which is the value to keep, and write, which says when to take it in.' },
        { task: 'cell', ask: 'Build it from four NANDs. The bottom two hold each other in place, as in the loop, and the top two decide what gets in. While write is on, the lamp copies data. When write goes off, the lamp stays as it is.' },
        { after: 'This is a cell. It remembers one digit for as long as the power is on.' }]
    },
    {
      title: 'Choosing between two wires',
      items: [
        { p: 'A machine that can do more than one thing needs a way to choose. This gate has two values coming in, {a} and {b}, and a third wire called pick. While pick is off, the lamp follows {a}. While pick is on, it follows {b}.' },
        { task: 'chooser', ask: 'Build the chooser from the gates in your drawer.' },
        { after: 'One pick wire can work a whole row of choosers. So a single wire can decide which of two numbers goes through.' },
        { task: 'chooser4', ask: 'If you like puzzles: this chooser holds eight NANDs. It can be done with four.' }]
    },
    {
      title: 'The tick of a clock',
      items: [
        { p: 'A NOT says the opposite of its input. Give it its own answer as input, and it can never be right.' },
        { task: 'blink', ask: 'Join the NOT to itself and see what it does.' },
        { p: 'A wire that keeps going on and off is called a clock. One on and one off make a tick. Ticks let the parts of a machine move together.' },
        { p: 'Say a machine has to add one to a number it remembers. If the new number goes straight back into the cells it came from, it is added to again, and again, with nothing to stop it. So we let it through in two halves, like a boat through a lock: one cell takes the value in while the clock is on, and a second cell lets it out when the clock goes off.' },
        { task: 'double', ask: 'Join two cells so that they are never both open at once. A cell is open while its write is on.' },
        { p: 'This is a double cell. A row of them, sharing one clock, is a register. A register holds one number, and the number can change only on a tick.' },
        { task: 'counter', ask: 'Build a counter from a register and an adder. On every tick, the register should take in its own number plus one. The thick wires here are four wires side by side.' },
        { after: 'You have just made something that moves one step on at every tick and never loses its place. The rest of the machine is built round this same loop.' }]
    },
    {
      title: 'Many rows, and picking one',
      items: [
        { p: 'Memory is a great many cells, set out in rows with one number to a row. The rows are numbered. To use one of them we need a gate that takes in a row’s number and turns on that row’s line, and no other. It is called a picker.' },
        { task: 'pick2', ask: 'Rows 0 and 1 are wired. Finish the lines for rows 2 and 3.' },
        { p: 'A row’s line does two things. It lets that row’s cells speak, and it lets “write” reach them. Below are the first sixteen rows of our computer’s memory. This is the real thing, running now.' },
        { panel: 'memory' },
        { after: 'The whole memory has 255 rows of sixteen cells, and one row that is buttons instead. A row’s number then takes eight digits, and the picker is built from the small one you made.' }]
    },
    {
      title: 'Instructions are numbers too',
      items: [
        { p: 'Here is the idea that makes a computer. Some of the numbers in memory can be instructions. In ours, the first four digits say what to do, and the last eight say which row to do it to. A list of instructions is a program.' },
        { p: 'The processor is the part that obeys them. It has three registers to watch. Place holds the number of the row to read next. Instruction holds the one just read. Hand holds the number being worked on.' },
        { p: 'Each instruction takes two ticks. Read: copy the row at place into instruction, and move place on by one. Do: carry the instruction out. Then read again. The picture shows the processor at work. You need only watch those three registers.' },
        { panel: 'processor' },
        { after: 'Nothing in there understands anything. Four digits go into a picker, one line comes on, and that line works the choosers and the write wires. Every gate, adder, chooser and register in there is a copy of one you built.' }]
    },
    {
      title: 'Names in place of numbers',
      items: [
        { p: 'You could write any program as numbers, but nobody would enjoy it. So we write words, and let the page turn each line into the number for one row. A name with a colon marks a row, so that other lines can speak of it. A bare number, as in “sub 1”, means the number itself. Anything after ; is a note for people.' },
        { p: 'Two instructions make long work out of short programs. Jump puts a new number in place, so the machine goes back and does the same rows again. Jumpzero does so only if the hand holds 0, which is how a program decides when to stop.' },
        { panel: 'names' },
        { after: 'The machine cannot multiply. You taught it to, with adding and jumping. Everything a computer can do that its gates cannot, it learned this way.' }]
    },
    {
      title: 'A screen that is only memory',
      items: [
        { p: 'Hang a lamp on every cell of rows 240 to 255 of memory, and you have a screen. Put a number in one of those rows, and its digits show as dots.' },
        { p: 'Buttons work the other way round. The machine can read three of them as if they were one more row of memory.' },
        { panel: 'screen' },
        { after: 'That was the last part. A program, a screen and three buttons: it is enough for a game.' }]
    }
  ];

  /* What each piece is, for the magnifier. */
  const ABOUT = {
    computer: 'Memory above, processor below, and the wires between them. The last square of memory is the game’s screen.',
    memory: '255 rows of sixteen cells and one row of buttons, drawn in sixteen squares. Most of the dots you see are the program.',
    processor: 'Reads a row, does what it says, reads the next.',
    memblock: 'Sixteen rows of memory.', memblockB: 'Sixteen rows. The last one is the three buttons, and the one before it is the sound.',
    memrow: 'One row holds one number.', buttonrow: 'This row has no cells. Its digits come straight from the buttons.', membit: 'One digit of one row: a cell, and two gates that let it speak when its row is picked.', buttonbit: 'Passes on a button when this row is picked.',
    tap: 'Lets a value through while its line is on, and passes on whatever comes from above.',
    adder16: 'Sixteen full adders, one for each digit. The carry runs from right to left.', full: 'Adds three digits: a, b and the carry from the right.', half: 'Adds two digits.',
    flip16: 'Flips every digit when we are taking away.', and16: 'Sixteen ANDs: dots that are on in both numbers.', or16: 'Sixteen ORs: dots that are on in either number.', xor16: 'Sixteen XORs: dots that are on in one number but not both.',
    choose16: 'Sixteen choosers worked by one pick wire.', choose8: 'Eight choosers worked by one pick wire.', chooser: 'Follows a while pick is off, and b while it is on.',
    reg16: 'A register: sixteen double cells that change only on a tick.', reg8: 'A register of eight double cells.', regbit: 'One digit of a register. The chooser keeps the old value or takes the new one.',
    double: 'Two cells that never listen at the same time.', cell: 'Remembers one digit.', plus1: 'A row of half adders with a carry coming in: it adds one.', pass8: 'Lets place through, or sends it back to 0 when the machine starts again.',
    pick4: 'Takes in four digits and turns on one line of sixteen.', pick2: 'Takes in two digits and turns on one line of four.', zerotest: 'A tree of ORs. If nothing in the hand is on, the hand is zero.',
    switchboard: 'Seven answers arrive at once. One line is on, and only its answer goes through to the hand.', control: 'Decides which write wires and choosers to turn on for this instruction.',
    not: 'On when its input is off.', and: 'On when both inputs are on.', or: 'On when at least one input is on.', xor: 'On when exactly one input is on.', nand: 'Off only when both inputs are on. Inside are two switches in a chain.'
  };
  // names given to pieces by where they sit in the processor
  const PLACES = {
    'cpu.place': 'Holds the number of the row to read next.', 'cpu.instruction': 'Holds the instruction being obeyed.', 'cpu.hand': 'Holds the number being worked on.', 'cpu.finger': 'Holds the number of a row, so that a program can move along the rows.',
    'cpu.turnCell': 'Off means read, on means do. It swaps on every tick.', 'cpu.other': 'Chooses the second number: from memory, or from the instruction itself.', 'cpu.next': 'Chooses the next place: one further on, or a jump.', 'cpu.rowChooser': 'Chooses which row of memory to use: place when reading, the instruction’s row when doing.', 'cpu.target': 'The row named in the instruction, or the one the finger points at.',
    loadRow: 'How a program gets in. While loading, memory listens to this desk and not to the processor.', loadData: 'How a program gets in. While loading, memory listens to this desk and not to the processor.', loadWrite: 'Passes on “write” from the processor or from the loading desk.', pulse: 'Lets “write” through only while the clock is on.'
  };

  window.Steps = { STEPS, ABOUT, PLACES };
})();
