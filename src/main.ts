import * as fs from 'fs';
import * as path from 'path';
import * as Local from '@getflywheel/local';
import * as LocalMain from '@getflywheel/local/main';
import { ApacheModulesState, IPC_EVENTS } from './constants';
import { listAvailableModuleFiles, listModules, readTemplate, setModule } from './modules';

export default function (context: LocalMain.AddonMainContext): void {
	const { siteData, localLogger, lightningServices, siteProcessManager } =
		LocalMain.getServiceContainer().cradle as any;

	const logger = localLogger.child({
		thread: 'main',
		addon: 'local-apache-modules',
	});

	/** Sites with template edits not yet applied by a restart. */
	const needsRestart = new Set<string>();

	const templatePathFor = (site: any): string =>
		path.join(LocalMain.formatHomePath(site.path), 'conf', 'apache', 'modules.conf.hbs');

	const isApacheSite = (site: any): boolean => Boolean(site?.services?.apache);

	/**
	 * Directory with the mod_*.so files of the site's apache lightning
	 * service. Preferred source is the service instance's own config
	 * variable (it feeds the {{ modules }} template var); fallback scans
	 * the lightning-services dir for the site's apache version.
	 */
	const modulesDirFor = (site: any): string | null => {
		try {
			const service = lightningServices.getSiteService(new Local.Site(site), 'apache');
			const dir = service?.configVariables?.modules;
			if (typeof dir === 'string' && fs.existsSync(dir)) {
				return dir;
			}
		} catch (err) {
			logger.warn(`Falling back to manual apache modules lookup: ${err?.message ?? err}`);
		}
		try {
			const version = site?.services?.apache?.version;
			const servicesRoot = path.join(context.environment.userDataPath, 'lightning-services');
			const serviceDir = fs
				.readdirSync(servicesRoot)
				.filter((dir) => dir.startsWith(`apache-${version}`))
				.sort()
				.pop();
			if (!serviceDir) {
				return null;
			}
			const binRoot = path.join(servicesRoot, serviceDir, 'bin');
			for (const platformDir of fs.readdirSync(binRoot)) {
				const candidate = path.join(binRoot, platformDir, 'modules');
				if (fs.existsSync(candidate)) {
					return candidate;
				}
			}
		} catch (err) {
			// reported through templateFound/modules emptiness
		}
		return null;
	};

	const buildState = (siteId: string): ApacheModulesState => {
		const site = siteData.getSite(siteId);
		const empty: ApacheModulesState = {
			isApache: false,
			templateFound: false,
			needsRestart: needsRestart.has(siteId),
			modules: [],
		};
		if (!site || !isApacheSite(site)) {
			return empty;
		}
		const contents = readTemplate(templatePathFor(site));
		if (contents === null) {
			return { ...empty, isApache: true };
		}
		const modulesDir = modulesDirFor(site);
		const available = modulesDir ? listAvailableModuleFiles(modulesDir) : [];
		return {
			isApache: true,
			templateFound: true,
			needsRestart: needsRestart.has(siteId),
			modules: listModules(contents, available),
		};
	};

	LocalMain.addIpcAsyncListener(IPC_EVENTS.GET_STATE, async (siteId: string) => buildState(siteId));

	LocalMain.addIpcAsyncListener(
		IPC_EVENTS.SET_MODULE,
		async (siteId: string, file: string, enabled: boolean) => {
			const site = siteData.getSite(siteId);
			if (site && isApacheSite(site)) {
				const hbsPath = templatePathFor(site);
				const contents = readTemplate(hbsPath);
				// Refuse locked modules server-side too, not just in the UI.
				const info = contents !== null
					? listModules(contents, []).find((module) => module.file === file)
					: null;
				if (contents !== null && (!info || !info.locked)) {
					const updated = setModule(contents, file, enabled);
					if (updated !== null) {
						fs.writeFileSync(hbsPath, updated);
						needsRestart.add(siteId);
						logger.info(`${enabled ? 'Enabled' : 'Disabled'} ${file} for site ${siteId}.`);
					}
				}
			}
			return buildState(siteId);
		},
	);

	LocalMain.addIpcAsyncListener(IPC_EVENTS.RESTART, async (siteId: string) => {
		const site = siteData.getSite(siteId);
		if (site) {
			try {
				await siteProcessManager.restart(new Local.Site(site));
				needsRestart.delete(siteId);
			} catch (err) {
				logger.error(`Restart failed for site ${siteId}: ${err?.message ?? err}`);
			}
		}
		return buildState(siteId);
	});
}
