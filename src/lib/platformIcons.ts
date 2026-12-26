// IGDB returns abbreviations where available, and full names otherwise.
const families: [RegExp, string][] = [
	[/^(playstation|ps(?:[1-5xp]|\s?(?:vita|vr2?))?\b|vita\b)/i, 'playstation'],
	[/^(xbox|x360|xone|xsx|xss|xb1|series [xs])/i, 'xbox'],
	[/^(?:nintendo )?switch|^nsw(?:2)?$/i, 'nintendoswitch'],
	[/^(nintendo|wii|nes|snes|n64|gc|ngc|gb[ac]?|nds|3ds|ds$)/i, 'nintendo'],
	[/^(pc$|pc \(microsoft|windows|win$|dos$)/i, 'windows'],
	[/^(mac|ios|iphone|ipad|apple)/i, 'apple'],
	[/^linux$/i, 'linux'],
	[/^android/i, 'android'],
	[/^steam/i, 'steam'],
	[/^(sega|dreamcast|genesis|saturn|mega drive)/i, 'sega'],
	[/^atari/i, 'atari'],
	[/^(oculus|meta quest)/i, 'oculus']
];

export function platformIcons(platforms?: string | null) {
	if (!platforms) return [];
	const names = platforms
		.split(',')
		.map((name) => name.trim())
		.filter(Boolean);
	const icons = new Set(
		names.map((name) => families.find(([pattern]) => pattern.test(name))?.[1] ?? 'other')
	);
	// Consistent ordering makes platform rows easier to compare across games.
	return [...families.map(([, icon]) => icon), 'other'].filter((icon) => icons.has(icon));
}
