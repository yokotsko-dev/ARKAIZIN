// Banner roster. Each banner lasts exactly one day (24h, UTC day boundary); the schedule rotates through this list.
// A character may appear in several banners when the theme really fits. Cards are character ids.
export const bannerList = [
  { id: 'shibuya', title: 'Shibuya Incident', theme: 'The night Shibuya fell: Jujutsu Kaisen\'s sorcerers and the King of Curses.', cardIds: ['gojo', 'sukuna', 'yuta', 'yuji', 'megumi', 'nobara', 'maki', 'todo', 'nanami', 'hakari', 'choso', 'mahito'] },
  { id: 'paradis', title: 'War for Paradis', theme: 'Paradis against the world: Attack on Titan\'s soldiers and Titan shifters.', cardIds: ['eren', 'levi', 'mikasa', 'armin', 'erwin', 'reiner', 'annie', 'sasha', 'jean', 'hange', 'zeke'] },
  { id: 'seireitei', title: 'Rescue in Soul Society', theme: 'Ichigo\'s invasion of Seireitei to save Rukia.', cardIds: ['ichigo', 'orihime', 'rukia', 'renji', 'chad', 'kenpachi', 'aizen', 'byakuya', 'uryu', 'urahara'] },
  { id: 'leaf', title: 'Leaf Village in Peril', theme: 'Team Kakashi and the shinobi who threatened the Hidden Leaf.', cardIds: ['madara', 'naruto', 'sakura', 'kakashi', 'sasuke', 'shikamaru', 'gaara', 'itachi', 'minato', 'pain', 'obito'] },
  { id: 'mugen', title: 'Mugen Train & Hashira', theme: 'Demon Slayer Corps: the Mugen Train crew and the Hashira.', cardIds: ['tanjiro', 'nezuko', 'rengoku', 'giyu', 'akaza', 'zenitsu', 'shinobu', 'inosuke', 'muzan', 'mitsuri'] },
  { id: 'hunters', title: 'Public Safety Devil Hunters', theme: 'Chainsaw Man\'s Public Safety Division and the Bomb Devil.', cardIds: ['reze', 'denji', 'power', 'aki', 'makima', 'kobeni', 'himeno'] },
  { id: 'strongest', title: 'Strongest of Every World', theme: 'The top fighters from across every anime world, side by side.', cardIds: ['ulquiorra', 'madara', 'gojo', 'sukuna', 'yuta', 'ichigo', 'aizen', 'kenpachi', 'levi', 'naruto', 'sasuke', 'tanjiro', 'reze', 'jinwoo', 'thomas', 'allmight', 'kafka', 'narumi', 'frieren', 'muzan', 'endeavor'] },
  { id: 'duel', title: 'Rivals and Duels', theme: 'Fighters tied by one great rivalry or fight.', cardIds: ['eren', 'mikasa', 'erwin', 'itachi', 'naruto', 'sasuke', 'gaara', 'renji', 'ichigo', 'aizen', 'yuji', 'todo', 'rengoku', 'giyu', 'akaza', 'denji', 'reze', 'aki', 'kafka', 'narumi', 'hoshina', 'deku', 'bakugo', 'rudo', 'jabber', 'zanka', 'lee', 'toji'] },
  { id: 'jeju', title: 'Jeju Island Raid', theme: 'Solo Leveling hunters entering the S-Rank ant nest.', cardIds: ['jinwoo', 'thomas', 'gunhee', 'igris', 'cha', 'yoo', 'baek'] },
  { id: 'pit', title: 'The Pit & Cleaners', theme: 'Gachiakuta Givers fighting through the abyssal refuse.', cardIds: ['rudo', 'enjin', 'riyo', 'jabber', 'zanka'] },
  { id: 'kaiju', title: 'Third Division Defense', theme: 'Defense Force officers and Kaiju No. 8 on the front line.', cardIds: ['kafka', 'narumi', 'mina', 'hoshina', 'kikoru', 'iharu'] },
  { id: 'ua', title: 'Plus Ultra: U.A. Heroes', theme: 'Class 1-A and the Symbol of Peace standing tall.', cardIds: ['deku', 'bakugo', 'todoroki', 'allmight', 'ochaco', 'kaminari', 'endeavor', 'dabi', 'toga', 'shigaraki'] },
];
export const allBanner = { id: 'all-stars', title: 'All-Worlds Summon (All Characters)', theme: 'All 98 fighters across every anime in one permanent gacha pool. Duplicates convert into Shards!', all: true, permanent: true };
export const DAY_MS = 86400000;
