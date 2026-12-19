export type ReleaseNote = {
	version: string;
	title: string;
	summary: string;
	items: string[];
};

/**
 * Add a new entry when publishing a new version and update package.json's
 * version at the same time. The acknowledgement is stored per user and per
 * version, so old entries do not reappear after a new release.
 */
const releaseNotes: Record<string, ReleaseNote> = {
	'2.2.1': {
		version: '2.2.1',
		title: 'Es gibt jetzt Changelogs!',
		summary:
			'Changelogs werden jetzt beim ersten Besuch nach einem Release angezeigt, damit meine fragwürdigen UX Design-Entscheidungen nicht mehr dafür sorgen, dass es Features gibt, die nur ich kenne :)',
		items: [
			'Changelogs, wow! Den hier siehst du weil du in den Settings gestöbert hast.',
			'Feature Beschreibungen, die weiter zurück liegen beschreibe ich jetzt aber nicht weil zu faul.'
		]
	},
	'2.3.0': {
		version: '2.3.0',
		title: 'Neuer Medientyp: Musik!',
		summary:
			'Musik kann jetzt genauso wie Games, Filme, Serien und Bücher getrackt werden. Außerdem gibt es dazu ein paar weitere kleine Verbesserungen.',
		items: [
			'Musik kann jetzt getrackt werden. Wenn dich das nicht interessiert, kannst du Musik in den Einstellungen einfach deaktivieren.',
			'Alben, EPs und Singles können getrackt werden. Die Musikdaten kommen von MusicBrainz (wenn die Daten Mist sind bin ich also nicht Schuld).',
			'Die Musik Suche funktioniert am besten mit Angabe von Artist + Titel.',
			'Die Settings wurden erweitert: Du kannst jetzt einstellen welche Art von Benachrichtigungen du bekommen willst.',
			'Die verschiedenen Anzeigemöglichkeiten deiner Medien (Filter-Button neben der aufklappbaren Suchleiste und der Medienauswahl) funktioniert jetzt mit der neuen Datenladestrategie.'
		]
	},
	'2.4.0': {
		version: '2.4.0',
		title: 'Deutsche Bücher und UX Verbesserungen',
		summary:
			'Bücher werden jetzt in mehreren APIs gesucht und Android Nutzer sollten ein besseres Erlebnis haben.',
		items: [
			'OpenLibrary war etwas kacke was Deutsche Bücher angeht. Die Daten werden deshalb jetzt auch mehreren APIs bezogen. Dadurch kann es vorkommen, dass doppelte Suchergebnisse angezeigt werden. Die sekundäre API hat aktuell außerdem Probleme, aber es wird scheinbar bereits dran gearbeitet und sollte dann zuverlässig funktionieren.',
			'Die PWA sollte bei Android nutzern jetzt besser auf das System Styling reagieren und nicht so leicht überschrieben werden. Kann es leider nicht selbst testen, da auf dem Emulator irgendwie auch vorher schon alles fine war.',
			'Die Interaktion mit der Bewertungsnanzeige wurde für Touchbedienung mit.. unpräzisen Fingern verbessert. ',
			'Die Graphen der Statistikansicht wurden mit 0 als Basiswert versehen. '
		]
	},
	'2.5.0': {
		version: '2.5.0',
		title: 'Review-Reaktionen, Manuelle Rewatches und bessere Musiksuche',
		summary: 'Zeig anderen, was du von ihrer Review hältst.',
		items: [
			'Klappe eine Review auf und wähle eine Reaktion. Das geht auch bei reinen Sternebewertungen. Ein kompakter Reaktions-Schnellzugriff und eine kuratierte Emoji-Auswahl machen das Reagieren einfach. Tippe auf die Anzahl, um zu sehen, wer wie reagiert hat.',
			'Im Social-Dialog siehst du jetzt auch die Bewertung deiner Followings für den jeweiligen Titel.',
			'Lange Benutzernamen werden in Listen gekürzt, damit die Oberfläche übersichtlich bleibt.',
			'Die dunkle Oberfläche und Systemleisten sind besser auf Android Geräte abgestimmt.',
			'Benachrichtigungen über Reaktionen auf deine Reviews kannst du in den Einstellungen ausschalten.',
			'Du kannst jetzt nach Artist, Titel oder beidem in beliebiger Reihenfolge suchen.',
			'Exakte Treffer landen weiter oben. Bei der Suche nach einem Artist siehst du häufiger die bekannten Alben vor Live-Aufnahmen und Remixen.',
			'Beim Scrollen überspringt die Musiksuche keine Treffer mehr.',
			'Der Datumswähler reagiert beim Scrollen präziser und springt pro Mausradschritt nur noch um einen Tag, Monat oder ein Jahr.',
			'In den erweiterten Feldern kannst du frühere, hier nicht erfasste Einträge zählen. Der Gesamtzähler und Rewatch-Status gelten für alle Einträge desselben Titels, und der Wert lässt sich von jedem Eintrag aus ändern.'
		]
	}
};

// Vite injects this from package.json at build time. Keeping package.json out
// of the browser bundle avoids dev-server HTML responses being imported as JS.
const currentVersion = import.meta.env.VITE_APP_VERSION;

export const currentReleaseNote: ReleaseNote = releaseNotes[currentVersion] ?? {
	version: currentVersion,
	title: 'Neu bei Media Logging',
	summary: 'Es gibt neue Änderungen in Media Logging.',
	items: ['Öffne den Changelog, um die neuesten Änderungen zu sehen.']
};

function compareVersions(left: string, right: string) {
	const leftParts = left.split('.').map((part) => Number.parseInt(part, 10) || 0);
	const rightParts = right.split('.').map((part) => Number.parseInt(part, 10) || 0);

	for (let index = 0; index < Math.max(leftParts.length, rightParts.length); index++) {
		const difference = (rightParts[index] ?? 0) - (leftParts[index] ?? 0);
		if (difference !== 0) return difference;
	}

	return 0;
}

/** All available releases, newest first, for the account changelog history. */
export const allReleaseNotes = [
	currentReleaseNote,
	...Object.values(releaseNotes).filter((release) => release.version !== currentReleaseNote.version)
].sort((left, right) => compareVersions(left.version, right.version));
