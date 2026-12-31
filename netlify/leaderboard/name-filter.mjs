// Decides if a name may appear on the leaderboard. No filter is perfect.
//
// To remove a name from the board, or to block a new word, add it to one of the two lists below
// and publish. The filter also runs when the board is read, so old names disappear too.

// Blocked everywhere, even inside a longer name. Only put words here that never appear in normal names.
// "tesclaude" is not a bad word: it was the name used to test the board, and this hides it.
const BLOCKED_ANYWHERE = `
  kontol kontl memek ngentot entot ngewe jembut bangsat anjing bajingan keparat pelacur lonte pepek jancok jancuk
  dancok diancuk cukimai pukimak pantek bokep colmek goblok goblog tolol brengsek bencong perkosa sundal telaso toket
  kampang ngaceng
  fuck bitch cunt nigger nigga faggot whore pussy penis vagina porn hentai asshole bastard motherf dildo blowjob
  handjob hitler slut wanker rapist pedophil paedophil
  tesclaude
`;

// Blocked only as a separate word, because normal names contain them: Asuna, Pantai, Hassan, Titin, Nazila.
const BLOCKED_WORDS = `
  asu asw babi tai taik kimak puki perek itil titit tetek peler pelir pler sange coli ewe ewean kentu jablay banci homo
  bego idiot kafir cokin cok cuk jnck jncok kntl kntol mmk mmek ajg anjg anjng njing bgst bgsat gblk gblg tll jmbt
  ngntt ngentt pntek pck
  shit shits shithead shitty bullshit dick dicks cock cocks ass arse tit tits boob boobs cum sex seks sexy anal rape
  fag fags hoe nazi nazis retard retarded fck fuk fuq wtf stfu milf bdsm negro kkk isis
`;

const toList = (text) => text.trim().split(/\s+/);

// "kontol" becomes k+o+n+t+o+l+, so "kooontoool" is found too.
const stretched = (word) => [...word].map((letter) => `${letter}+`).join("");
const anywhere = new RegExp(toList(BLOCKED_ANYWHERE).map(stretched).join("|"));
const wholeWord = new RegExp(`^(?:${toList(BLOCKED_WORDS).map(stretched).join("|")})$`);

// Numbers that people use as letters: k0nt0l, 4njing. "1" can be an i or an l, so we try both.
const LOOKALIKES = { 0: "o", 3: "e", 4: "a", 5: "s", 6: "g", 7: "t", 8: "b", 9: "g" };
const asLetters = (text, one) => text.replace(/\d/g, (digit) => (digit === "1" ? one : LOOKALIKES[digit] ?? ""));

// Returns "ok", "format" or "blocked".
export function checkName(name) {
  // Only simple letters, numbers and spaces: no links, no hidden characters, no HTML.
  if (typeof name !== "string" || !/^[A-Za-z0-9 ]+$/.test(name)) return "format";
  const tidy = tidyName(name);
  if (tidy.length < 2 || tidy.length > 12) return "format";
  // More than 4 digits could be a phone number. Private numbers do not belong on a public list.
  if (tidy.replace(/\D/g, "").length > 4) return "format";
  return isBlocked(tidy.toLowerCase()) ? "blocked" : "ok";
}

export function tidyName(name) {
  return name.trim().replace(/ +/g, " ");
}

function isBlocked(name) {
  const withoutEndNumbers = name.replace(/\d+(?= |$)/g, "");
  const readings = [
    name.replace(/\d/g, " "), // asu123 -> asu
    asLetters(name, "i"), asLetters(name, "l"),
    asLetters(withoutEndNumbers, "i"), asLetters(withoutEndNumbers, "l"), // 4su99 -> asu
  ];
  return readings.some((reading) => {
    const joined = reading.replace(/ /g, ""); // "a s u" -> asu
    return anywhere.test(joined) || [joined, ...reading.split(" ")].some((word) => wholeWord.test(word));
  });
}
