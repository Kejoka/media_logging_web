import tailwindcss from '@tailwindcss/vite';
import adapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { defineConfig, loadEnv } from 'vite';
import packageJson from './package.json' with { type: 'json' };

export default defineConfig(({ command, mode, isPreview }) => {
	const value =
		command === 'serve' && !isPreview
			? loadEnv(mode, process.cwd(), 'DEV_PORT').DEV_PORT?.trim()
			: undefined;
	const port = Number(value);
	if (value && (!/^\d+$/.test(value) || port < 1 || port > 65535)) {
		throw new Error('DEV_PORT must be an integer between 1 and 65535.');
	}

	return {
		server: value ? { port, strictPort: true } : {},
		// Keep action failures and redirects on the same Kit instance as the SSR runtime.
		ssr: { optimizeDeps: { exclude: ['@sveltejs/kit'], include: ['@supabase/ssr'] } },
		plugins: [
			tailwindcss(),
			sveltekit({
				preprocess: vitePreprocess(),
				adapter: adapter()
			})
		],
		define: {
			'import.meta.env.VITE_APP_VERSION': JSON.stringify(packageJson.version)
		}
	};
});
