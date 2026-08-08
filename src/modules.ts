import * as fs from 'fs';
import { ApacheModuleInfo } from './constants';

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
export const REQUIRED_MODULES = new Set([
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

export const moduleNameOf = (file: string): string => file.replace(/^mod_/, '').replace(/\.so$/, '');

export const moduleSymbolOf = (file: string): string => `${moduleNameOf(file)}_module`;

interface ParsedLine {
	index: number;
	commented: boolean;
	file: string;
	inBlock: boolean;
}

const parseLines = (contents: string): { lines: string[]; found: ParsedLine[] } => {
	const lines = contents.split('\n');
	const found: ParsedLine[] = [];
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
export const listModules = (templateContents: string, availableFiles: string[]): ApacheModuleInfo[] => {
	const { found } = parseLines(templateContents);
	const byFile = new Map<string, ParsedLine[]>();
	for (const line of found) {
		byFile.set(line.file, [...(byFile.get(line.file) ?? []), line]);
	}
	const files = new Set<string>([...availableFiles, ...byFile.keys()]);
	const modules: ApacheModuleInfo[] = [];
	for (const file of files) {
		if (/^mod_mpm_/.test(file)) {
			continue;
		}
		const name = moduleNameOf(file);
		const lines = byFile.get(file) ?? [];
		const enabled = lines.some((line) => !line.commented);
		const conditional = lines.length > 0 && lines.every((line) => line.inBlock);
		const required = REQUIRED_MODULES.has(name);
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

/**
 * Toggle a module in the template text. Returns the new contents, or null
 * when nothing changed. Enabling prefers uncommenting an existing line and
 * otherwise inserts after the last top-level LoadModule line; disabling
 * comments the line(s) out (never deletes, so re-enabling restores the
 * original). Lines inside Handlebars blocks are never touched.
 */
export const setModule = (templateContents: string, file: string, enabled: boolean): string | null => {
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
		const newLine = `LoadModule ${moduleSymbolOf(file)} "{{ modules }}/${file}"`;
		const topLevelEnabled = found.filter((line) => !line.inBlock && !line.commented);
		const anchor = topLevelEnabled.length
			? topLevelEnabled[topLevelEnabled.length - 1].index
			: -1;
		if (anchor >= 0) {
			lines.splice(anchor + 1, 0, newLine);
		} else {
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

export const readTemplate = (hbsPath: string): string | null => {
	try {
		return fs.readFileSync(hbsPath, 'utf8');
	} catch (err) {
		return null;
	}
};

export const listAvailableModuleFiles = (modulesDir: string): string[] => {
	try {
		return fs.readdirSync(modulesDir).filter((file) => /^mod_[\w.]+\.so$/.test(file));
	} catch (err) {
		return [];
	}
};
