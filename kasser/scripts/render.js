// Renders an entry in the Kasser transcription syntax into HTML.
// The syntax is defined in the ⲣⲉⲙⲛ̀Ⲭⲏⲙⲓ pipeline, at
// dictionary/marcion_sourceforge_net/kasser.py. This is a port of its
// substitutions, minus the validation, which the pipeline already enforces.

// A siglum: an optional asterisk, a base, then any sequence of superscripts
// (`^`) and subscripts (`~`). A² is a base of its own.
const siglumRegex = /^(\*)?(A\^2|\p{Script=Latin})((?:[\^~][^\^~]+)*)$/u;
const siglumMarkRegex = /([\^~])([^\^~]+)/gu;

function siglumReplace(_, g1) {
	const siglum = g1.match(siglumRegex);
	if (!siglum) {
		console.error("Error! Invalid siglum:", g1);
		return `[[${g1}]]`;
	}
	const [, asterisk, base, marks] = siglum;
	let html = asterisk ? "&ast;" : "";
	html += base === "A^2" ? "<i>A</i><sup>2</sup>" : `<i>${base}</i>`;
	for (const [, marker, mark] of marks.matchAll(siglumMarkRegex)) {
		html += marker === "^" ? `<sup><i>${mark}</i></sup>` : `<sub>${mark}</sub>`;
	}
	return `<span class="dialect">${html}</span>`;
}

function languageReplace(_, g1) {
	// An asterisk marks a Coptic form as a reconstruction.
	const asterisk = g1.startsWith("*") ? "&ast;" : "";
	const text = g1.replace(/^\*/, "");
	let lang;
	if (/\p{Script=Greek}/u.test(text)) {
		lang = "greek";
	} else if (/\p{Script=Coptic}/u.test(text)) {
		lang = "coptic";
	} else {
		console.error("Error! Can not determine the language of bracketed expression:", g1);
		return `[[${g1}]]`;
	}
	return `<span class="${lang}">${asterisk}${text}</span>`;
}

// Kasser's addenda are on two pages: p. 115 for the pages up to 35, and p. 116
// for the rest.
function addendaPage(page) {
	return parseInt(page) <= 35 ? 115 : 116;
}

// A double dagger marks an addendum, and links to its page in the scan. The
// page of the entry is unknown in the editor, where the mark is not a link.
function addendumMark(page) {
	if (!page) {
		return "<sup>‡</sup>";
	}
	const addenda = addendaPage(page);
	const url = `http://remnqymi.com/crum/?mode=ifao&amp;query=${addenda}`;
	return `<sup><a class="addendum-mark" href="${url}" target="_blank" title="Addenda (${addenda})">‡</a></sup>`;
}

function addendumReplace(del, ins, page) {
	return (del ? `<del>${del}</del>` : "") + (del && ins ? " " : "") + (ins ? `<ins>${ins}</ins>` : "") + addendumMark(page);
}

// The Crum page that Kasser prints in the margin: `\295a `. The space is part of
// the notation. A page in the middle of an entry also starts a new paragraph.
function crumPageReplace(_, page, offset) {
	const url = `http://remnqymi.com/crum/?mode=book&amp;query=${page}`;
	return `${offset ? "</p><p>" : ""}<a class="crum-page" href="${url}" target="_blank">${page}</a>`;
}

// The order is load-bearing; it follows kasser.py.
const substitutions = page => [
	[/&/g, "&amp;"],
	[/</g, "&lt;"],
	[/>/g, "&gt;"],
	// A double underscore marks a gloss, as in Crum. It must precede italics,
	// which take a single underscore.
	[/__(.+?)__/g, "<em>$1</em>"],
	[/_(.+?)_/g, "<i>$1</i>"],
	// A siglum must be matched before other bracketed text.
	[/(?<!\[)\[\[(\*?\p{Script=Latin}[^\[\]]*)\]\](?!\])/gu, siglumReplace],
	[/(?<!\[)\[\[(.*?)\]\](?!\])/gu, languageReplace],
	// A subscript outside a siglum is parenthesized, a number, or a word:
	// [[ⲁⲁ]]~(h), (ManiP~(qq)), M~2M~4, (C 206,46 ~vl?).
	[/~(\([^()]*\)|\d+|[a-z?]+)/g, "<sub>$1</sub>"],
	[/\\\\?n/g, "</p><p>"],
	// A superscript outside a siglum.
	[/\^([-–—\w\p{L}]+)/gu, "<sup>$1</sup>"],
	[/\/\/(.*?)\/\/(.*?)\/\//g, (_, del, ins) => addendumReplace(del, ins, page)],
	// This must follow the addenda, which would otherwise match the slashes of
	// the URLs.
	[/\\(\d+[ab]) /g, crumPageReplace],
];

// The page is that of the entry in Kasser's book, e.g. `32a`, if known.
export default function render(entry, page) {
	for (const [regex, replacement] of substitutions(page)) {
		entry = entry.replace(regex, replacement);
	}
	return `<p>${entry}</p>`;
}
