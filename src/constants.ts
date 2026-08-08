export const IPC_EVENTS = {
	GET_STATE: 'local-apache-modules:get-state',
	SET_MODULE: 'local-apache-modules:set-module',
	RESTART: 'local-apache-modules:restart',
};

export interface ApacheModuleInfo {
	/** e.g. "mod_headers.so" */
	file: string;
	/** e.g. "headers" */
	name: string;
	/** Loaded by an uncommented LoadModule line in modules.conf.hbs. */
	enabled: boolean;
	/** A LoadModule line (commented or not) exists in the template. */
	present: boolean;
	/** Toggling is blocked; see lockReason. */
	locked: boolean;
	lockReason: 'required' | 'conditional' | null;
}

export interface ApacheModulesState {
	/** Site's HTTP service is apache. */
	isApache: boolean;
	/** conf/apache/modules.conf.hbs was found. */
	templateFound: boolean;
	/** A toggle was applied that still needs a site restart. */
	needsRestart: boolean;
	modules: ApacheModuleInfo[];
}
