import React, { useCallback, useEffect, useState } from 'react';
import type { Site } from '@getflywheel/local';
import { ipcAsync } from '@getflywheel/local/renderer';
import { PrimaryButton } from '@getflywheel/local-components';
import { ApacheModuleInfo, ApacheModulesState, IPC_EVENTS } from './constants';

interface Props {
	site: Site;
}

/**
 * The Tools panel: two sections (Loaded / Available), a filter box, and a
 * restart bar that appears once a toggle has been applied to the template.
 */
const ApacheModulesPanel = ({ site }: Props) => {
	const [state, setState] = useState<ApacheModulesState | null>(null);
	const [filter, setFilter] = useState('');
	const [busy, setBusy] = useState<string | null>(null);
	const [restarting, setRestarting] = useState(false);

	const refresh = useCallback(async () => {
		setState(await ipcAsync(IPC_EVENTS.GET_STATE, site.id));
	}, [site.id]);

	useEffect(() => {
		setState(null);
		setFilter('');
		refresh();
	}, [site.id]);

	const onToggle = async (module: ApacheModuleInfo) => {
		if (module.locked || busy) {
			return;
		}
		setBusy(module.file);
		try {
			setState(await ipcAsync(IPC_EVENTS.SET_MODULE, site.id, module.file, !module.enabled));
		} finally {
			setBusy(null);
		}
	};

	const onRestart = async () => {
		setRestarting(true);
		try {
			setState(await ipcAsync(IPC_EVENTS.RESTART, site.id));
		} finally {
			setRestarting(false);
		}
	};

	if (state === null) {
		return <div className="LocalApacheModules_Pane">Loading…</div>;
	}

	if (!state.isApache) {
		return (
			<div className="LocalApacheModules_Pane">
				<p>This site's web server is not Apache — module management does not apply.</p>
			</div>
		);
	}

	if (!state.templateFound) {
		return (
			<div className="LocalApacheModules_Pane">
				<p>
					No <code>conf/apache/modules.conf.hbs</code> found for this site — nothing to manage.
				</p>
			</div>
		);
	}

	const lockLabel = (module: ApacheModuleInfo): string | null => {
		if (module.lockReason === 'required') {
			return 'required by Local';
		}
		if (module.lockReason === 'conditional') {
			return 'template-managed';
		}
		return null;
	};

	const needle = filter.trim().toLowerCase();
	const visible = state.modules.filter((module) => !needle || module.name.includes(needle));
	const loaded = visible.filter((module) => module.enabled);
	const available = visible.filter((module) => !module.enabled);

	const renderRow = (module: ApacheModuleInfo) => (
		<label
			key={module.file}
			className={
				module.locked
					? 'LocalApacheModules_Row LocalApacheModules_Row--locked'
					: 'LocalApacheModules_Row'
			}
			title={module.file}
		>
			<input
				type="checkbox"
				checked={module.enabled}
				disabled={module.locked || busy !== null}
				onChange={() => onToggle(module)}
			/>
			<span className="LocalApacheModules_Name">{module.name}</span>
			{lockLabel(module) && <span className="LocalApacheModules_Badge">{lockLabel(module)}</span>}
		</label>
	);

	return (
		<div className="LocalApacheModules_Pane">
			{state.needsRestart && (
				<div className="LocalApacheModules_RestartBar">
					<span>Changes apply after a site restart.</span>
					<PrimaryButton onClick={onRestart} disabled={restarting} style={{ padding: '5px 14px' }}>
						{restarting ? 'Restarting…' : 'Restart site now'}
					</PrimaryButton>
				</div>
			)}
			<input
				type="text"
				className="LocalApacheModules_Filter"
				placeholder="Filter modules…"
				value={filter}
				onChange={(e) => setFilter(e.target.value)}
				spellCheck={false}
			/>
			<h3 className="LocalApacheModules_Heading">Loaded ({loaded.length})</h3>
			<div className="LocalApacheModules_Grid">{loaded.map(renderRow)}</div>
			<h3 className="LocalApacheModules_Heading">Available ({available.length})</h3>
			<div className="LocalApacheModules_Grid">{available.map(renderRow)}</div>
			<p className="LocalApacheModules_Footnote">
				Toggles edit this site's <code>conf/apache/modules.conf.hbs</code> (comment/uncomment —
				nothing is deleted). Modules marked “required by Local” are referenced by the generated
				Apache configuration; “template-managed” lines sit inside Handlebars conditionals.
			</p>
		</div>
	);
};

export default ApacheModulesPanel;
