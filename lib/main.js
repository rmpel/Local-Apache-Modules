"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
Object.defineProperty(exports, "__esModule", { value: true });
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const Local = __importStar(require("@getflywheel/local"));
const LocalMain = __importStar(require("@getflywheel/local/main"));
const constants_1 = require("./constants");
const modules_1 = require("./modules");
function default_1(context) {
    const { siteData, localLogger, lightningServices, siteProcessManager } = LocalMain.getServiceContainer().cradle;
    const logger = localLogger.child({
        thread: 'main',
        addon: 'local-apache-modules',
    });
    /** Sites with template edits not yet applied by a restart. */
    const needsRestart = new Set();
    const templatePathFor = (site) => path.join(LocalMain.formatHomePath(site.path), 'conf', 'apache', 'modules.conf.hbs');
    const isApacheSite = (site) => { var _a; return Boolean((_a = site === null || site === void 0 ? void 0 : site.services) === null || _a === void 0 ? void 0 : _a.apache); };
    /**
     * Directory with the mod_*.so files of the site's apache lightning
     * service. Preferred source is the service instance's own config
     * variable (it feeds the {{ modules }} template var); fallback scans
     * the lightning-services dir for the site's apache version.
     */
    const modulesDirFor = (site) => {
        var _a, _b, _c, _d;
        try {
            const service = lightningServices.getSiteService(new Local.Site(site), 'apache');
            const dir = (_a = service === null || service === void 0 ? void 0 : service.configVariables) === null || _a === void 0 ? void 0 : _a.modules;
            if (typeof dir === 'string' && fs.existsSync(dir)) {
                return dir;
            }
        }
        catch (err) {
            logger.warn(`Falling back to manual apache modules lookup: ${(_b = err === null || err === void 0 ? void 0 : err.message) !== null && _b !== void 0 ? _b : err}`);
        }
        try {
            const version = (_d = (_c = site === null || site === void 0 ? void 0 : site.services) === null || _c === void 0 ? void 0 : _c.apache) === null || _d === void 0 ? void 0 : _d.version;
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
        }
        catch (err) {
            // reported through templateFound/modules emptiness
        }
        return null;
    };
    const buildState = (siteId) => {
        const site = siteData.getSite(siteId);
        const empty = {
            isApache: false,
            templateFound: false,
            needsRestart: needsRestart.has(siteId),
            modules: [],
        };
        if (!site || !isApacheSite(site)) {
            return empty;
        }
        const contents = (0, modules_1.readTemplate)(templatePathFor(site));
        if (contents === null) {
            return Object.assign(Object.assign({}, empty), { isApache: true });
        }
        const modulesDir = modulesDirFor(site);
        const available = modulesDir ? (0, modules_1.listAvailableModuleFiles)(modulesDir) : [];
        return {
            isApache: true,
            templateFound: true,
            needsRestart: needsRestart.has(siteId),
            modules: (0, modules_1.listModules)(contents, available),
        };
    };
    LocalMain.addIpcAsyncListener(constants_1.IPC_EVENTS.GET_STATE, async (siteId) => buildState(siteId));
    LocalMain.addIpcAsyncListener(constants_1.IPC_EVENTS.SET_MODULE, async (siteId, file, enabled) => {
        const site = siteData.getSite(siteId);
        if (site && isApacheSite(site)) {
            const hbsPath = templatePathFor(site);
            const contents = (0, modules_1.readTemplate)(hbsPath);
            // Refuse locked modules server-side too, not just in the UI.
            const info = contents !== null
                ? (0, modules_1.listModules)(contents, []).find((module) => module.file === file)
                : null;
            if (contents !== null && (!info || !info.locked)) {
                const updated = (0, modules_1.setModule)(contents, file, enabled);
                if (updated !== null) {
                    fs.writeFileSync(hbsPath, updated);
                    needsRestart.add(siteId);
                    logger.info(`${enabled ? 'Enabled' : 'Disabled'} ${file} for site ${siteId}.`);
                }
            }
        }
        return buildState(siteId);
    });
    LocalMain.addIpcAsyncListener(constants_1.IPC_EVENTS.RESTART, async (siteId) => {
        var _a;
        const site = siteData.getSite(siteId);
        if (site) {
            try {
                await siteProcessManager.restart(new Local.Site(site));
                needsRestart.delete(siteId);
            }
            catch (err) {
                logger.error(`Restart failed for site ${siteId}: ${(_a = err === null || err === void 0 ? void 0 : err.message) !== null && _a !== void 0 ? _a : err}`);
            }
        }
        return buildState(siteId);
    });
}
exports.default = default_1;
//# sourceMappingURL=main.js.map