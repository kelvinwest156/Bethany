// Biblical Ranks (Places of Scripture), Badges (Characters), Games Data, and Live Story

export interface BiblicalRank {
  name: string;
  subtitle: string;
  minTalents: number;
  color: string;
}

export const BIBLICAL_RANKS: BiblicalRank[] = [
  { name: 'Nazareth', subtitle: 'Humble Beginnings', minTalents: 0, color: '#6F7B74' },
  { name: 'Capernaum', subtitle: 'Town by the Sea', minTalents: 100, color: '#2E6F8E' },
  { name: 'Bethlehem', subtitle: 'House of Bread', minTalents: 250, color: '#2F5D46' },
  { name: 'Jericho', subtitle: 'City of Palms', minTalents: 450, color: '#C45D3E' },
  { name: 'Mount Carmel', subtitle: 'Peak of Fire', minTalents: 700, color: '#B57B24' },
  { name: 'Jerusalem', subtitle: 'City of Peace', minTalents: 1000, color: '#7A4E94' },
  { name: 'Mount Zion', subtitle: 'Hall of Heroes', minTalents: 1500, color: '#9E581A' },
];

export function getBiblicalRank(talents: number): {
  current: BiblicalRank;
  next: BiblicalRank | null;
  progressPct: number;
} {
  let current = BIBLICAL_RANKS[0];
  let next: BiblicalRank | null = BIBLICAL_RANKS[1];

  for (let i = 0; i < BIBLICAL_RANKS.length; i++) {
    if (talents >= BIBLICAL_RANKS[i].minTalents) {
      current = BIBLICAL_RANKS[i];
      next = BIBLICAL_RANKS[i + 1] || null;
    }
  }

  if (!next) return { current, next: null, progressPct: 100 };
  const span = next.minTalents - current.minTalents;
  const gained = talents - current.minTalents;
  return {
    current,
    next,
    progressPct: Math.min(100, Math.max(0, Math.round((gained / span) * 100))),
  };
}

export interface CharacterBadge {
  id: string;
  title: string;
  character: string;
  description: string;
  emoji: string;
  bg: string;
  text: string;
}

export const CHARACTER_BADGES: Record<string, CharacterBadge> = {
  magi_generosity: {
    id: 'magi_generosity',
    title: "Magi's Generosity",
    character: 'The Wise Men',
    description: 'Joined a church Gift Exchange to bless another member',
    emoji: '🌟',
    bg: '#FDF4E3',
    text: '#9B6514',
  },
  solomon_crown: {
    id: 'solomon_crown',
    title: "Solomon's Crown",
    character: 'King Solomon',
    description: 'Scored 80%+ in Scrolls of Solomon Bible Trivia',
    emoji: '👑',
    bg: '#F3EDF8',
    text: '#6A4485',
  },
  joshua_trumpet: {
    id: 'joshua_trumpet',
    title: "Joshua's Trumpet",
    character: 'Joshua',
    description: 'Brought down the Walls of Jericho within 7 marches',
    emoji: '🎺',
    bg: '#FCEEE9',
    text: '#A8472B',
  },
  barnabas_heart: {
    id: 'barnabas_heart',
    title: "Barnabas's Heart",
    character: 'Barnabas',
    description: 'Encouraged the church through prayers or Barnabas Boosts',
    emoji: '🕊️',
    bg: '#E8F1EC',
    text: '#234735',
  },
  esther_voice: {
    id: 'esther_voice',
    title: "Esther's Voice",
    character: 'Queen Esther',
    description: 'Spoke up and shared a post in the Upper Room',
    emoji: '🔥',
    bg: '#FDECF0',
    text: '#963A4E',
  },
  daniel_wisdom: {
    id: 'daniel_wisdom',
    title: "Daniel's Wisdom",
    character: 'Prophet Daniel',
    description: 'Solved an Upper Room Who Am I mystery on Clue 1 or 2',
    emoji: '📜',
    bg: '#EAF3F7',
    text: '#245873',
  },
};

export const FELLOWSHIP_GROUPS = [
  'Elders & Leadership',
  'Choir & Worship',
  'Youth & Young Adults',
  'Ushers & Protocol',
  'Media & Tech',
  'Hospitality',
  "Children's Ministry",
  'Prayer Band',
  'General Fellowship',
];

export const NEHEMIAH_GATES = [
  { name: 'Sheep Gate', stones: 0 },
  { name: 'Fish Gate', stones: 100 },
  { name: 'Old Gate', stones: 250 },
  { name: 'Valley Gate', stones: 400 },
  { name: 'Water Gate', stones: 600 },
  { name: 'Temple Courtyard', stones: 900 },
];

export function getNehemiahGate(stones: number) {
  let current = NEHEMIAH_GATES[0];
  let next = NEHEMIAH_GATES[1];
  for (let i = 0; i < NEHEMIAH_GATES.length; i++) {
    if (stones >= NEHEMIAH_GATES[i].stones) {
      current = NEHEMIAH_GATES[i];
      next = NEHEMIAH_GATES[i + 1] || NEHEMIAH_GATES[NEHEMIAH_GATES.length - 1];
    }
  }
  return { current, next };
}

// ---------- GAME 1: SCROLLS OF SOLOMON (TRIVIA BY BIBLE BOOK) ----------

export interface TriviaQuestion {
  id: string;
  deck: 'genesis' | 'exodus_joshua' | 'psalms_proverbs' | 'gospels' | 'acts_epistles';
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  reference: string;
  solomonHint: string;
}

export const SOLOMON_DECKS = [
  { id: 'all', label: 'All Scrolls Mix', bookTag: 'Genesis – Revelation', emoji: '📖' },
  { id: 'genesis', label: 'Book of Genesis', bookTag: 'Origins & Patriarchs', emoji: '🌿' },
  { id: 'exodus_joshua', label: 'Exodus & Joshua', bookTag: 'Deliverance & Conquest', emoji: '⛰️' },
  { id: 'psalms_proverbs', label: 'Psalms & Proverbs', bookTag: 'Songs & Wisdom', emoji: '👑' },
  { id: 'gospels', label: 'The Four Gospels', bookTag: 'Matthew, Mark, Luke, John', emoji: '✨' },
  { id: 'acts_epistles', label: 'Acts & Epistles', bookTag: 'The Early Church', emoji: '🔥' },
] as const;

export const SOLOMON_QUESTIONS: TriviaQuestion[] = [
  // GENESIS
  {
    id: 'q-g1',
    deck: 'genesis',
    question: 'Which mountain range did Noah’s ark come to rest on after the floodwaters receded?',
    options: ['Mount Sinai', 'Mountains of Ararat', 'Mount Carmel', 'Mount Hermon'],
    correctIndex: 1,
    reference: 'Genesis 8:4',
    solomonHint: 'Look in Genesis chapter 8 — it starts with the letter A.',
  },
  {
    id: 'q-g2',
    deck: 'genesis',
    question: 'What was the name of the place where Jacob dreamed of a stairway reaching up to heaven?',
    options: ['Bethel', 'Hebron', 'Beersheba', 'Shiloh'],
    correctIndex: 0,
    reference: 'Genesis 28:19',
    solomonHint: 'The name literally means "House of God" (Genesis 28).',
  },
  {
    id: 'q-g3',
    deck: 'genesis',
    question: 'Who was the father of Methuselah, the oldest recorded person in the Bible?',
    options: ['Noah', 'Seth', 'Enoch', 'Lamech'],
    correctIndex: 2,
    reference: 'Genesis 5:21–24',
    solomonHint: 'He walked faithfully with God and was taken up without seeing death.',
  },
  {
    id: 'q-g4',
    deck: 'genesis',
    question: 'In Egypt, what new name did Pharaoh give to Joseph after he interpreted Pharaoh’s dreams?',
    options: ['Belteshazzar', 'Zaphenath-Paneah', 'Potiphera', 'Jedidiah'],
    correctIndex: 1,
    reference: 'Genesis 41:45',
    solomonHint: 'Found in Genesis 41 — Belteshazzar was Daniel’s Babylonian name, not Joseph’s!',
  },
  {
    id: 'q-g5',
    deck: 'genesis',
    question: 'Which two cities did Abraham’s nephew Lot live near before being rescued by angels?',
    options: ['Tyre and Sidon', 'Sodom and Gomorrah', 'Nineveh and Tarshish', 'Ur and Haran'],
    correctIndex: 1,
    reference: 'Genesis 13:12; 19:1',
    solomonHint: 'Look in Genesis 19 — located in the lush Jordan valley.',
  },
  // EXODUS & JOSHUA
  {
    id: 'q-e1',
    deck: 'exodus_joshua',
    question: 'What was the name of Moses’ older sister who watched over his basket in the Nile?',
    options: ['Deborah', 'Zipporah', 'Miriam', 'Rahab'],
    correctIndex: 2,
    reference: 'Exodus 2:4; 15:20',
    solomonHint: 'She later led the Israelite women in song with a timbrel after crossing the Red Sea.',
  },
  {
    id: 'q-e2',
    deck: 'exodus_joshua',
    question: 'In the Battle of Jericho, how many times did Israel march around the city on the seventh day?',
    options: ['Once', 'Three times', 'Seven times', 'Twelve times'],
    correctIndex: 2,
    reference: 'Joshua 6:15',
    solomonHint: 'Once a day for six days, then a special number of laps on the seventh day (Joshua 6).',
  },
  {
    id: 'q-e3',
    deck: 'exodus_joshua',
    question: 'What sign did Rahab hang in her window in Jericho so the Israelite spies would protect her family?',
    options: ['An olive branch', 'A scarlet cord', 'A brass lamp', 'A white banner'],
    correctIndex: 1,
    reference: 'Joshua 2:18',
    solomonHint: 'Joshua 2 mentions a bright red rope tied in the window.',
  },
  {
    id: 'q-e4',
    deck: 'exodus_joshua',
    question: 'Which skilled artisan from the tribe of Judah was filled with God’s Spirit to craft the Tabernacle?',
    options: ['Bezalel', 'Hur', 'Caleb', 'Achan'],
    correctIndex: 0,
    reference: 'Exodus 31:2–5',
    solomonHint: 'Named in Exodus 31 alongside his partner Oholiab.',
  },
  {
    id: 'q-e5',
    deck: 'exodus_joshua',
    question: 'Over which valley did Joshua pray for the sun to stand still during battle?',
    options: ['Valley of Elah', 'Valley of Aijalon', 'Valley of Dry Bones', 'Kidron Valley'],
    correctIndex: 1,
    reference: 'Joshua 10:12',
    solomonHint: '"Sun, stand still over Gibeon, and you, moon, over the Valley of..." (Joshua 10).',
  },
  // PSALMS & PROVERBS
  {
    id: 'q-p1',
    deck: 'psalms_proverbs',
    question: 'Which Psalm is the longest chapter in the entire Bible, celebrating God’s Word?',
    options: ['Psalm 23', 'Psalm 91', 'Psalm 119', 'Psalm 150'],
    correctIndex: 2,
    reference: 'Psalm 119',
    solomonHint: 'It has 176 verses structured around the 22 letters of the Hebrew alphabet!',
  },
  {
    id: 'q-p2',
    deck: 'psalms_proverbs',
    question: 'Complete the proverb: "As iron sharpens iron, so..."',
    options: [
      'wisdom guards the heart',
      'one person sharpens another',
      'a gentle answer turns away wrath',
      'a cheerful heart is good medicine',
    ],
    correctIndex: 1,
    reference: 'Proverbs 27:17',
    solomonHint: 'Proverbs 27:17 is all about friendship and mutual growth.',
  },
  {
    id: 'q-p3',
    deck: 'psalms_proverbs',
    question: 'According to Psalm 133:1, what is "good and pleasant"?',
    options: [
      'Singing hymns at midnight',
      'When God’s people live together in unity',
      'Bringing tithes into the storehouse',
      'Meditating on the law day and night',
    ],
    correctIndex: 1,
    reference: 'Psalm 133:1',
    solomonHint: 'A classic verse about church fellowship and harmony!',
  },
  {
    id: 'q-p4',
    deck: 'psalms_proverbs',
    question: 'Which tiny creature does Proverbs 6 tell us to observe so we can learn diligence?',
    options: ['The sparrow', 'The honeybee', 'The ant', 'The locust'],
    correctIndex: 2,
    reference: 'Proverbs 6:6',
    solomonHint: '"Go to the ____, you sluggard; consider its ways and be wise!"',
  },
  {
    id: 'q-p5',
    deck: 'psalms_proverbs',
    question: 'Who is credited as the author of Psalm 90, the oldest Psalm in the book?',
    options: ['King David', 'Asaph', 'Moses', 'King Solomon'],
    correctIndex: 2,
    reference: 'Psalm 90 (Superscription)',
    solomonHint: 'Its title reads: "A prayer of ____ the man of God."',
  },
  // GOSPELS
  {
    id: 'q-go1',
    deck: 'gospels',
    question: 'In which village did Mary, Martha, and Lazarus host Jesus — the inspiration for this app’s name?',
    options: ['Bethsaida', 'Bethany', 'Emmaus', 'Cana'],
    correctIndex: 1,
    reference: 'John 11:1; 12:1–3',
    solomonHint: 'Just two miles from Jerusalem, where Mary poured perfume from an alabaster jar!',
  },
  {
    id: 'q-go2',
    deck: 'gospels',
    question: 'Which three gifts did the Magi from the East present to young Jesus in Bethlehem?',
    options: [
      'Silver, olive oil, and cinnamon',
      'Gold, frankincense, and myrrh',
      'Gold, cedarwood, and linen',
      'Alabaster, honey, and frankincense',
    ],
    correctIndex: 1,
    reference: 'Matthew 2:11',
    solomonHint: 'Our church Gift Exchange wishlists are named after these exact three treasures!',
  },
  {
    id: 'q-go3',
    deck: 'gospels',
    question: 'In which town did Jesus perform His very first recorded miracle, turning water into wine?',
    options: ['Nazareth', 'Capernaum', 'Cana in Galilee', 'Jericho'],
    correctIndex: 2,
    reference: 'John 2:1–11',
    solomonHint: 'John chapter 2 opens at a joyful wedding feast in Galilee.',
  },
  {
    id: 'q-go4',
    deck: 'gospels',
    question: 'Which Pharisee came to visit Jesus privately "at night" to ask about being born again?',
    options: ['Gamaliel', 'Nicodemus', 'Caiaphas', 'Joseph of Arimathea'],
    correctIndex: 1,
    reference: 'John 3:1–2',
    solomonHint: 'Our anonymous gift-exchange whisper feature is named after him!',
  },
  {
    id: 'q-go5',
    deck: 'gospels',
    question: 'Which road were two disciples walking along when the risen Jesus joined them and explained the Scriptures?',
    options: ['Road to Damascus', 'Road to Jericho', 'Road to Emmaus', 'Road to Gaza'],
    correctIndex: 2,
    reference: 'Luke 24:13–32',
    solomonHint: 'Luke 24 — our church icebreaker game is named after this memorable walk!',
  },
  {
    id: 'q-go6',
    deck: 'gospels',
    question: 'What kind of tree did Zacchaeus climb in Jericho just to catch a glimpse of Jesus?',
    options: ['Olive tree', 'Fig tree', 'Sycamore-fig tree', 'Cedar tree'],
    correctIndex: 2,
    reference: 'Luke 19:4',
    solomonHint: 'Luke 19 — starts with the letter S!',
  },
  // ACTS & EPISTLES
  {
    id: 'q-a1',
    deck: 'acts_epistles',
    question: 'In which city were the disciples of Jesus first called "Christians"?',
    options: ['Jerusalem', 'Corinth', 'Antioch', 'Ephesus'],
    correctIndex: 2,
    reference: 'Acts 11:26',
    solomonHint: 'Acts 11 — Barnabas and Saul taught a great number of people in this Syrian city.',
  },
  {
    id: 'q-a2',
    deck: 'acts_epistles',
    question: 'What does the name "Barnabas" mean, reflecting his uplifting role in the early church?',
    options: ['Rock of Faith', 'Son of Encouragement', 'Man of Peace', 'Gift of God'],
    correctIndex: 1,
    reference: 'Acts 4:36',
    solomonHint: 'Acts 4:36 — our church encouragement note feature is called a Barnabas Boost!',
  },
  {
    id: 'q-a3',
    deck: 'acts_epistles',
    question: 'Which hospitable woman in Philippi, a dealer in purple cloth, opened her home to Paul’s team?',
    options: ['Priscilla', 'Phoebe', 'Lydia', 'Dorcas'],
    correctIndex: 2,
    reference: 'Acts 16:14–15',
    solomonHint: 'Paul met her at a place of prayer by the river in Acts 16.',
  },
  {
    id: 'q-a4',
    deck: 'acts_epistles',
    question: 'Which chapter in the New Testament is famously known as the "Hall of Faith / Heroes"?',
    options: ['Romans 8', '1 Corinthians 13', 'Hebrews 11', 'Ephesians 6'],
    correctIndex: 2,
    reference: 'Hebrews 11',
    solomonHint: 'It repeatedly says "By faith Abel... By faith Noah... By faith Abraham..."',
  },
  {
    id: 'q-a5',
    deck: 'acts_epistles',
    question: 'In Acts 1, whom did the apostles choose after praying and casting lots to join the Eleven?',
    options: ['Stephen', 'Matthias', 'Silas', 'Apollos'],
    correctIndex: 1,
    reference: 'Acts 1:26',
    solomonHint: 'The lot fell to him over Joseph called Barsabbas.',
  },
];

// ---------- GAME 2: WALLS OF JERICHO (7-MARCH WORD PUZZLE) ----------

export interface JerichoWord {
  word: string;
  category: 'Bible Character' | 'Sacred Place' | 'Book of the Bible' | 'Biblical Treasure';
  clue: string;
  fact: string;
  reference: string;
}

export const JERICHO_WORDS: JerichoWord[] = [
  {
    word: 'BETHANY',
    category: 'Sacred Place',
    clue: 'Warm village near Jerusalem where Mary, Martha, and Lazarus welcomed Jesus.',
    fact: 'Bethany was also where Mary anointed Jesus with precious nard from an alabaster jar.',
    reference: 'John 12:1–3',
  },
  {
    word: 'BARNABAS',
    category: 'Bible Character',
    clue: 'Early church encourager who vouched for Paul and sold a field to help believers.',
    fact: 'His given name was Joseph, and the apostles nicknamed him "Son of Encouragement."',
    reference: 'Acts 4:36',
  },
  {
    word: 'BETHLEHEM',
    category: 'Sacred Place',
    clue: '"House of Bread" — birthplace of King David and Jesus.',
    fact: 'The Magi followed the star here to present Gold, Frankincense, and Myrrh.',
    reference: 'Matthew 2:1–11',
  },
  {
    word: 'NEHEMIAH',
    category: 'Book of the Bible',
    clue: 'Cupbearer to the king who rallied everyone to rebuild Jerusalem’s walls in 52 days!',
    fact: 'People worked side-by-side in community — our church Wall monument honors this teamwork.',
    reference: 'Nehemiah 6:15',
  },
  {
    word: 'GALILEE',
    category: 'Sacred Place',
    clue: 'Northern region and sparkling sea where Jesus called fishermen to follow Him.',
    fact: 'Most of Jesus’ parables and miracles happened around the shores of Galilee.',
    reference: 'Matthew 4:18–23',
  },
  {
    word: 'ESTHER',
    category: 'Book of the Bible',
    clue: 'Courageous queen raised up "for such a time as this" to rescue her people.',
    fact: 'The book of Esther celebrates God’s providence and brave intercession.',
    reference: 'Esther 4:14',
  },
  {
    word: 'SOLOMON',
    category: 'Bible Character',
    clue: 'King who prayed for wisdom instead of riches and authored thousands of proverbs.',
    fact: 'Leaders traveled from as far as Sheba to hear his wisdom.',
    reference: '1 Kings 3:9–12',
  },
  {
    word: 'ALABASTER',
    category: 'Biblical Treasure',
    clue: 'Precious translucent stone jar broken open as an extravagant gift of love.',
    fact: 'Jesus promised that this act of generosity would be remembered wherever the gospel is told.',
    reference: 'Mark 14:3–9',
  },
  {
    word: 'ZACCHAEUS',
    category: 'Bible Character',
    clue: 'Short tax collector in Jericho who climbed a sycamore tree and threw a generous feast.',
    fact: 'After meeting Jesus, he joyfully gave half his possessions to the poor!',
    reference: 'Luke 19:1–10',
  },
  {
    word: 'CAPERNAUM',
    category: 'Sacred Place',
    clue: 'Lakeside town that served as Jesus’ ministry headquarters in Galilee.',
    fact: 'Here four friends lowered a paralyzed man through a roof so Jesus could heal him!',
    reference: 'Mark 2:1–5',
  },
  {
    word: 'PHILIPPIANS',
    category: 'Book of the Bible',
    clue: 'Paul’s joy-filled thank-you letter to a generous partner church.',
    fact: 'Written from prison, yet mentions "joy" or "rejoice" over a dozen times!',
    reference: 'Philippians 4:4',
  },
  {
    word: 'EMMAUS',
    category: 'Sacred Place',
    clue: 'Village seven miles from Jerusalem where two disciples recognized Jesus as He broke bread.',
    fact: 'Their hearts burned within them as they talked together along the road.',
    reference: 'Luke 24:13–35',
  },
  {
    word: 'DEBORAH',
    category: 'Bible Character',
    clue: 'Prophetess and judge who held court under a palm tree and led Israel to victory.',
    fact: 'She composed one of the oldest victory songs in all of Scripture in Judges 5.',
    reference: 'Judges 4:4–5',
  },
  {
    word: 'SHOFAR',
    category: 'Biblical Treasure',
    clue: 'Ram’s horn trumpet blown by priests during the seven marches around Jericho.',
    fact: 'Used in Scripture to announce celebrations, jubilees, and sacred assemblies.',
    reference: 'Joshua 6:4',
  },
  {
    word: 'ANTIOCH',
    category: 'Sacred Place',
    clue: 'Vibrant, diverse early church where believers were first called Christians.',
    fact: 'It became the launching hub for Paul and Barnabas’s missionary journeys.',
    reference: 'Acts 11:26',
  },
  {
    word: 'PROVERBS',
    category: 'Book of the Bible',
    clue: '31-chapter treasury of practical everyday wisdom, friendship, and generosity.',
    fact: 'Many believers read one chapter a day to match the days of the month!',
    reference: 'Proverbs 1:1–7',
  },
];

// ---------- GAME 3: WHO AM I? — UPPER ROOM MYSTERY (5-CLUE DEDUCTION) ----------

export interface WhoAmIMystery {
  id: string;
  answer: string;
  choices: string[];
  clues: [string, string, string, string, string];
  bio: string;
  reference: string;
}

export const WHO_AM_I_MYSTERIES: WhoAmIMystery[] = [
  {
    id: 'w-1',
    answer: 'Zacchaeus',
    choices: ['Matthew', 'Zacchaeus', 'Bartimaeus', 'Nicodemus'],
    clues: [
      'I lived in the City of Palms and held a wealthy but unpopular civic job.',
      'My curiosity was bigger than my stature when a crowd came through town.',
      'I solved my visibility problem by climbing into the branches of a sycamore-fig tree.',
      'Jesus called me by name and invited Himself over to my house for dinner.',
      'Overjoyed, I vowed to give half my wealth to the poor and repay anyone I cheated fourfold!',
    ],
    bio: 'Zacchaeus of Jericho experienced a radical transformation of generosity in a single afternoon with Jesus.',
    reference: 'Luke 19:1–10',
  },
  {
    id: 'w-2',
    answer: 'Ruth',
    choices: ['Naomi', 'Ruth', 'Hannah', 'Abigail'],
    clues: [
      'I was originally from the land of Moab, outside Israel.',
      'I chose radical loyalty to my grieving mother-in-law when I could have returned home.',
      'I gleaned leftover barley in the fields of Bethlehem to care for my family.',
      'A kind kinsman-redeemer named Boaz noticed my faithfulness and protected me.',
      'My famous vow begins: "Where you go I will go, and where you stay I will stay."',
    ],
    bio: 'Ruth became the great-grandmother of King David and appears in the genealogy of Jesus!',
    reference: 'Ruth 1:16; 4:13–17',
  },
  {
    id: 'w-3',
    answer: 'Barnabas',
    choices: ['Silas', 'Barnabas', 'Timothy', 'Apollos'],
    clues: [
      'I was a Levite originally from the island of Cyprus.',
      'I sold a field I owned and laid the money at the apostles’ feet to help believers in need.',
      'When everyone in Jerusalem feared a newly converted Saul, I stood beside him and vouched for him.',
      'I traveled to Antioch to encourage the brand-new church and later mentored my cousin John Mark.',
      'The apostles gave me a nickname that literally means "Son of Encouragement"!',
    ],
    bio: 'Barnabas models the exact spirit of church community: generous, welcoming, and always lifting others up.',
    reference: 'Acts 4:36–37; 9:27',
  },
  {
    id: 'w-4',
    answer: 'Daniel',
    choices: ['Ezekiel', 'Joseph', 'Daniel', 'Nehemiah'],
    clues: [
      'I was carried off to Babylon as a teenager and given the court name Belteshazzar.',
      'My three friends and I requested vegetables and water instead of the king’s rich menu.',
      'God gave me wisdom to interpret dreams and even mysterious handwriting on a palace wall.',
      'I prayed three times a day by my open window facing Jerusalem even when a law forbade it.',
      'An angel shut the mouths of hungry lions so I walked out of the den without a scratch!',
    ],
    bio: 'Daniel served faithfully with integrity and excellence across multiple empires for decades.',
    reference: 'Daniel 1–6',
  },
  {
    id: 'w-5',
    answer: 'Queen Esther',
    choices: ['Queen Esther', 'Miriam', 'Deborah', 'Lydia'],
    clues: [
      'My Hebrew name was Hadassah, and I was raised by my cousin Mordecai.',
      'I won favor in the royal palace of Susa in Persia.',
      'I asked my entire community to fast and pray with me for three days before taking a huge risk.',
      'I hosted two royal banquets to bravely expose Haman’s wicked plot.',
      'Mordecai reminded me I may have come to my royal position "for such a time as this."',
    ],
    bio: 'Esther combined prayerful courage, wisdom, and hospitality to save her entire nation.',
    reference: 'Esther 2–7',
  },
  {
    id: 'w-6',
    answer: 'Gideon',
    choices: ['Samson', 'Gideon', 'David', 'Jonathan'],
    clues: [
      'When an angel first greeted me as a "mighty warrior," I was hiding in a winepress threshing wheat!',
      'I asked God for two miraculous signs using morning dew and a wool fleece.',
      'God trimmed my army down from 32,000 soldiers to just 300 men who lapped water carefully.',
      'Instead of swords, my tiny band carried clay jars, torches, and trumpets into the night.',
      'When we smashed our jars and blew our trumpets, the Midianite camp panicked and fled!',
    ],
    bio: 'Gideon’s story shows how God loves using ordinary, hesitant people to accomplish extraordinary things.',
    reference: 'Judges 6–7',
  },
  {
    id: 'w-7',
    answer: 'Lydia',
    choices: ['Priscilla', 'Phoebe', 'Lydia', 'Martha'],
    clues: [
      'I was an entrepreneur originally from Thyatira who specialized in luxury purple cloth.',
      'I gathered with other women by a riverside outside Philippi to pray on the Sabbath.',
      'The Lord opened my heart to respond to Paul’s message, and my whole household was baptized.',
      'I immediately insisted that Paul and his companions stay as guests in my home.',
      'My house became the very first meeting place for the joyful church in Philippi!',
    ],
    bio: 'Lydia is celebrated as Europe’s first recorded Christian convert and a pillar of church hospitality.',
    reference: 'Acts 16:14–15, 40',
  },
  {
    id: 'w-8',
    answer: 'Jonathan',
    choices: ['Jonathan', 'Solomon', 'Absalom', 'Samuel'],
    clues: [
      'I was a crown prince, yet I never chased power or jealousy.',
      'With only my armor-bearer, I climbed a steep rocky pass and sparked a famous victory.',
      'I gave my own royal robe, tunic, bow, and belt to my best friend as a covenant gift.',
      'I once used secret archery signals in a field to warn my friend when he was in danger.',
      'My loyal friendship with David is one of the most treasured bonds in the entire Bible.',
    ],
    bio: 'Jonathan’s selfless loyalty and gift-giving spirit make him a shining example of true friendship.',
    reference: '1 Samuel 18:1–4; 20',
  },
];

// ---------- GAME 4: ROAD TO EMMAUS (FELLOWSHIP ICEBREAKERS BY BIBLE PLACE) ----------

export interface EmmausPrompt {
  id: string;
  place: 'cana' | 'bethany' | 'sinai' | 'nineveh';
  placeName: string;
  vibe: string;
  prompt: string;
  verse: string;
}

export const EMMAUS_PLACES = {
  cana: {
    name: 'Cana',
    vibe: 'Joy & Laughter',
    color: '#C98A2B',
    bg: '#FDF4E3',
    emoji: '🎉',
  },
  bethany: {
    name: 'Bethany',
    vibe: 'Gratitude & Friendship',
    color: '#2F5D46',
    bg: '#E8F1EC',
    emoji: '🏡',
  },
  sinai: {
    name: 'Mount Sinai',
    vibe: 'Faith & Testimony',
    color: '#2E6F8E',
    bg: '#EAF3F7',
    emoji: '⛰️',
  },
  nineveh: {
    name: 'Nineveh',
    vibe: 'Wild & Funny',
    color: '#C45D3E',
    bg: '#FCEEE9',
    emoji: '🐋',
  },
} as const;

export const EMMAUS_PROMPTS: EmmausPrompt[] = [
  // CANA
  {
    id: 'em-c1',
    place: 'cana',
    placeName: 'Cana',
    vibe: 'Joy & Laughter',
    prompt: 'What is the funniest or most unexpected gift you have ever received (or accidentally given)?',
    verse: 'Proverbs 17:22',
  },
  {
    id: 'em-c2',
    place: 'cana',
    placeName: 'Cana',
    vibe: 'Joy & Laughter',
    prompt: 'If our church hosted a talent show next Sunday, what quirky hidden skill would you secretly enter?',
    verse: 'Psalm 126:2',
  },
  {
    id: 'em-c3',
    place: 'cana',
    placeName: 'Cana',
    vibe: 'Joy & Laughter',
    prompt: 'Which dish at a church potluck disappears fastest — and which one are you definitely lining up twice for?',
    verse: 'Ecclesiastes 9:7',
  },
  {
    id: 'em-c4',
    place: 'cana',
    placeName: 'Cana',
    vibe: 'Joy & Laughter',
    prompt: 'If you could invite any Bible character to sit at your table for Sunday lunch, who gets the seat and what are you serving?',
    verse: 'John 2:1–2',
  },
  // BETHANY
  {
    id: 'em-b1',
    place: 'bethany',
    placeName: 'Bethany',
    vibe: 'Gratitude & Friendship',
    prompt: 'Shout out someone in this church (big or small moment!) who encouraged you or made you smile recently.',
    verse: '1 Thessalonians 5:11',
  },
  {
    id: 'em-b2',
    place: 'bethany',
    placeName: 'Bethany',
    vibe: 'Gratitude & Friendship',
    prompt: 'What is your favorite Sunday fellowship memory from this past year?',
    verse: 'Psalm 133:1',
  },
  {
    id: 'em-b3',
    place: 'bethany',
    placeName: 'Bethany',
    vibe: 'Gratitude & Friendship',
    prompt: 'What small act of hospitality always makes you feel instantly at home?',
    verse: 'Romans 12:13',
  },
  {
    id: 'em-b4',
    place: 'bethany',
    placeName: 'Bethany',
    vibe: 'Gratitude & Friendship',
    prompt: 'Are you more of a Martha (busy making sure everyone is fed!) or a Mary (sitting right by the conversation)?',
    verse: 'Luke 10:38–42',
  },
  // MOUNT SINAI
  {
    id: 'em-s1',
    place: 'sinai',
    placeName: 'Mount Sinai',
    vibe: 'Faith & Testimony',
    prompt: 'Share one answered prayer — big or surprisingly small — that reminded you God sees you this year.',
    verse: 'Psalm 107:1',
  },
  {
    id: 'em-s2',
    place: 'sinai',
    placeName: 'Mount Sinai',
    vibe: 'Faith & Testimony',
    prompt: 'Which Bible verse or worship song has been your anchor lately, and why?',
    verse: 'Psalm 119:105',
  },
  {
    id: 'em-s3',
    place: 'sinai',
    placeName: 'Mount Sinai',
    vibe: 'Faith & Testimony',
    prompt: 'What is one bold hope or prayer you are carrying into the new season ahead?',
    verse: 'Jeremiah 29:11',
  },
  {
    id: 'em-s4',
    place: 'sinai',
    placeName: 'Mount Sinai',
    vibe: 'Faith & Testimony',
    prompt: 'If you could witness one miracle from Scripture in person, which moment would you pick?',
    verse: 'Exodus 14:21',
  },
  // NINEVEH
  {
    id: 'em-n1',
    place: 'nineveh',
    placeName: 'Nineveh',
    vibe: 'Wild & Funny',
    prompt: 'Would you rather spend 3 days inside Jonah’s giant fish OR spend 40 days cleaning cages on Noah’s Ark?',
    verse: 'Jonah 1:17',
  },
  {
    id: 'em-n2',
    place: 'nineveh',
    placeName: 'Nineveh',
    vibe: 'Wild & Funny',
    prompt: 'Would you rather have Samson’s strength (but never get a haircut again!) OR Solomon’s wisdom (but host 1,000 guests every dinner)?',
    verse: 'Judges 16:17',
  },
  {
    id: 'em-n3',
    place: 'nineveh',
    placeName: 'Nineveh',
    vibe: 'Wild & Funny',
    prompt: 'If modern group chats existed in the Bible, which disciple would send 47 voice notes in a row and who would just reply with a thumbs-up?',
    verse: 'Luke 9:33',
  },
  {
    id: 'em-n4',
    place: 'nineveh',
    placeName: 'Nineveh',
    vibe: 'Wild & Funny',
    prompt: 'You have to walk 7 laps around the sanctuary with your church group — what hype worship song is playing on repeat?',
    verse: 'Joshua 6:4',
  },
];

// ---------- LIVE SUNDAY BONUS: "JOURNEY TO BETHLEHEM" LEFT-RIGHT PASS GAME ----------

export interface LeftRightParagraph {
  id: number;
  title: string;
  text: string;
}

export const BETHLEHEM_LEFT_RIGHT_STORY: LeftRightParagraph[] = [
  {
    id: 1,
    title: 'Part 1 — The Star Appears',
    text: 'Long ago in the quiet hills of Judea, everyone was getting ready for a journey! Wait — make sure your wrapped gift is RIGHT in your lap before we begin. In the East, three Wise Men looked up and spotted a bright star shining RIGHT above the horizon. They knew nothing should be LEFT behind, so they packed Gold, Frankincense, and Myrrh and headed straight toward Bethlehem!',
  },
  {
    id: 2,
    title: 'Part 2 — Through the Markets of Jericho',
    text: 'As their camels trotted along the dusty road, one Wise Man looked LEFT at the palm trees and looked RIGHT at the glowing desert sunset. "Are you sure we turned RIGHT at the last crossroads?" he laughed. "Yes!" replied his friend. "If we had gone LEFT, we would have ended up back in Babylon — and we definitely want to get this gift delivery RIGHT!"',
  },
  {
    id: 3,
    title: 'Part 3 — Shepherds on the Hillside',
    text: 'Meanwhile, out in the fields near Bethlehem, shepherds were watching their flocks by night. Suddenly an angel appeared RIGHT in front of them! Sheep scattered to the LEFT, lambs hopped to the RIGHT, and the sky filled with choir music louder than our church choir on Sunday morning! The shepherds LEFT their quiet hill right away and hurried into town.',
  },
  {
    id: 4,
    title: 'Part 4 — Arriving in Bethlehem',
    text: 'No one wanted to be LEFT out of the celebration! Looking LEFT and looking RIGHT down the lantern-lit streets, the Wise Men finally found the house where the star stood still RIGHT overhead. With joyful hearts, they opened their treasures — not a single frown was LEFT in the room, and every heart felt RIGHT at home!',
  },
  {
    id: 5,
    title: 'Part 5 — The Final Blessing!',
    text: 'And just like that first joyful gathering, our church family is here RIGHT now to celebrate generosity and love! Pass your gift one last time to the LEFT... wait, bring it RIGHT back! Now look at the person on your LEFT, smile at the person on your RIGHT, and hold tight to the gift RIGHT in your hands — it is yours to unwrap with joy!',
  },
];
