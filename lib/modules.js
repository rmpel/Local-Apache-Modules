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
exports.listAvailableModuleFiles = exports.readTemplate = exports.setModule = exports.listModules = exports.moduleSymbolOf = exports.moduleNameOf = exports.REQUIRED_MODULES = void 0;
const fs = __importStar(require("fs"));
/**
 * Pure parse/edit logic for a site's conf/apache/modules.conf.hbs.
 *
 * The template is Handlebars: LoadModule lines reference the service's
 * modules dir as `{{ modules }}`, and some lines sit inside conditional
 * blocks ({{#if shouldUseFcgid}}, {{#unless os.windows}}). Lines inside
 * blocks are template-managed and never touched. The file is recompiled by
 * Local on every site start, so edits here apply after a restart.
 */
/**
 * Modules Local's stock configuration depends on (referenced by the
 * generated apache2.conf/site.conf or required for PHP/WordPress to work).
 * Disabling any of these prevents Apache from starting or breaks the site,
 * so the UI refuses. MPMs are handled outside modules.conf and are excluded
 * from the listing entirely.
 */
exports.REQUIRED_MODULES = new Set([
    'access_compat',
    'alias',
    'auth_basic',
    'authn_core',
    'authn_file',
    'authz_core',
    'authz_host',
    'authz_user',
    'dir',
    'env',
    'fcgid',
    'filter',
    'log_config',
    'mime',
    'proxy',
    'proxy_fcgi',
    'rewrite',
    'setenvif',
    'unixd',
]);
const LOAD_MODULE_LINE = /^(\s*)(#+\s*)?LoadModule\s+(\S+)\s+"?\{\{\s*modules\s*\}\}\/(mod_[\w.]+\.so)"?\s*$/;
const BLOCK_OPEN = /^\s*\{\{[#^]/;
const BLOCK_CLOSE = /^\s*\{\{\//;
const moduleNameOf = (file) => file.replace(/^mod_/, '').replace(/\.so$/, '');
exports.moduleNameOf = moduleNameOf;
const moduleSymbolOf = (file) => `${(0, exports.moduleNameOf)(file)}_module`;
exports.moduleSymbolOf = moduleSymbolOf;
const parseLines = (contents) => {
    const lines = contents.split('\n');
    const found = [];
    let depth = 0;
    lines.forEach((line, index) => {
        if (BLOCK_OPEN.test(line)) {
            depth += 1;
            return;
        }
        if (BLOCK_CLOSE.test(line)) {
            depth = Math.max(0, depth - 1);
            return;
        }
        const match = LOAD_MODULE_LINE.exec(line);
        if (match) {
            found.push({
                index,
                commented: Boolean(match[2]),
                file: match[4],
                inBlock: depth > 0,
            });
        }
    });
    return { lines, found };
};
/**
 * Merge the template's LoadModule lines with the modules physically
 * available in the lightning service. MPM modules are excluded (Apache
 * loads exactly one MPM outside modules.conf).
 */
const listModules = (templateContents, availableFiles) => {
    var _a, _b;
    const { found } = parseLines(templateContents);
    const byFile = new Map();
    for (const line of found) {
        byFile.set(line.file, [...((_a = byFile.get(line.file)) !== null && _a !== void 0 ? _a : []), line]);
    }
    const files = new Set([...availableFiles, ...byFile.keys()]);
    const modules = [];
    for (const file of files) {
        if (/^mod_mpm_/.test(file)) {
            continue;
        }
        const name = (0, exports.moduleNameOf)(file);
        const lines = (_b = byFile.get(file)) !== null && _b !== void 0 ? _b : [];
        const enabled = lines.some((line) => !line.commented);
        const conditional = lines.length > 0 && lines.every((line) => line.inBlock);
        const required = exports.REQUIRED_MODULES.has(name);
        modules.push({
            file,
            name,
            enabled,
            present: lines.length > 0,
            locked: required || conditional,
            lockReason: required ? 'required' : conditional ? 'conditional' : null,
        });
    }
    modules.sort((a, b) => a.name.localeCompare(b.name));
    return modules;
};
exports.listModules = listModules;
/**
 * Toggle a module in the template text. Returns the new contents, or null
 * when nothing changed. Enabling prefers uncommenting an existing line and
 * otherwise inserts after the last top-level LoadModule line; disabling
 * comments the line(s) out (never deletes, so re-enabling restores the
 * original). Lines inside Handlebars blocks are never touched.
 */
const setModule = (templateContents, file, enabled) => {
    const { lines, found } = parseLines(templateContents);
    const editable = found.filter((line) => line.file === file && !line.inBlock);
    if (enabled) {
        if (editable.some((line) => !line.commented)) {
            return null;
        }
        const commented = editable.find((line) => line.commented);
        if (commented) {
            lines[commented.index] = lines[commented.index].replace(/^(\s*)#+\s*/, '$1');
            return lines.join('\n');
        }
        const newLine = `LoadModule ${(0, exports.moduleSymbolOf)(file)} "{{ modules }}/${file}"`;
        const topLevelEnabled = found.filter((line) => !line.inBlock && !line.commented);
        const anchor = topLevelEnabled.length
            ? topLevelEnabled[topLevelEnabled.length - 1].index
            : -1;
        if (anchor >= 0) {
            lines.splice(anchor + 1, 0, newLine);
        }
        else {
            lines.push(newLine);
        }
        return lines.join('\n');
    }
    const active = editable.filter((line) => !line.commented);
    if (!active.length) {
        return null;
    }
    for (const line of active) {
        lines[line.index] = lines[line.index].replace(/^(\s*)/, '$1# ');
    }
    return lines.join('\n');
};
exports.setModule = setModule;
const readTemplate = (hbsPath) => {
    try {
        return fs.readFileSync(hbsPath, 'utf8');
    }
    catch (err) {
        return null;
    }
};
exports.readTemplate = readTemplate;
const listAvailableModuleFiles = (modulesDir) => {
    try {
        return fs.readdirSync(modulesDir).filter((file) => /^mod_[\w.]+\.so$/.test(file));
    }
    catch (err) {
        return [];
    }
};
exports.listAvailableModuleFiles = listAvailableModuleFiles;
//# sourceMappingURL=modules.js.map