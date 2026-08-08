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
const react_1 = __importStar(require("react"));
const renderer_1 = require("@getflywheel/local/renderer");
const local_components_1 = require("@getflywheel/local-components");
const constants_1 = require("./constants");
/**
 * The Tools panel: two sections (Loaded / Available), a filter box, and a
 * restart bar that appears once a toggle has been applied to the template.
 */
const ApacheModulesPanel = ({ site }) => {
    const [state, setState] = (0, react_1.useState)(null);
    const [filter, setFilter] = (0, react_1.useState)('');
    const [busy, setBusy] = (0, react_1.useState)(null);
    const [restarting, setRestarting] = (0, react_1.useState)(false);
    const refresh = (0, react_1.useCallback)(async () => {
        setState(await (0, renderer_1.ipcAsync)(constants_1.IPC_EVENTS.GET_STATE, site.id));
    }, [site.id]);
    (0, react_1.useEffect)(() => {
        setState(null);
        setFilter('');
        refresh();
    }, [site.id]);
    const onToggle = async (module) => {
        if (module.locked || busy) {
            return;
        }
        setBusy(module.file);
        try {
            setState(await (0, renderer_1.ipcAsync)(constants_1.IPC_EVENTS.SET_MODULE, site.id, module.file, !module.enabled));
        }
        finally {
            setBusy(null);
        }
    };
    const onRestart = async () => {
        setRestarting(true);
        try {
            setState(await (0, renderer_1.ipcAsync)(constants_1.IPC_EVENTS.RESTART, site.id));
        }
        finally {
            setRestarting(false);
        }
    };
    if (state === null) {
        return react_1.default.createElement("div", { className: "LocalApacheModules_Pane" }, "Loading\u2026");
    }
    if (!state.isApache) {
        return (react_1.default.createElement("div", { className: "LocalApacheModules_Pane" },
            react_1.default.createElement("p", null, "This site's web server is not Apache \u2014 module management does not apply.")));
    }
    if (!state.templateFound) {
        return (react_1.default.createElement("div", { className: "LocalApacheModules_Pane" },
            react_1.default.createElement("p", null,
                "No ",
                react_1.default.createElement("code", null, "conf/apache/modules.conf.hbs"),
                " found for this site \u2014 nothing to manage.")));
    }
    const lockLabel = (module) => {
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
    const renderRow = (module) => (react_1.default.createElement("label", { key: module.file, className: module.locked
            ? 'LocalApacheModules_Row LocalApacheModules_Row--locked'
            : 'LocalApacheModules_Row', title: module.file },
        react_1.default.createElement("input", { type: "checkbox", checked: module.enabled, disabled: module.locked || busy !== null, onChange: () => onToggle(module) }),
        react_1.default.createElement("span", { className: "LocalApacheModules_Name" }, module.name),
        lockLabel(module) && react_1.default.createElement("span", { className: "LocalApacheModules_Badge" }, lockLabel(module))));
    return (react_1.default.createElement("div", { className: "LocalApacheModules_Pane" },
        state.needsRestart && (react_1.default.createElement("div", { className: "LocalApacheModules_RestartBar" },
            react_1.default.createElement("span", null, "Changes apply after a site restart."),
            react_1.default.createElement(local_components_1.PrimaryButton, { onClick: onRestart, disabled: restarting, style: { padding: '5px 14px' } }, restarting ? 'Restarting…' : 'Restart site now'))),
        react_1.default.createElement("input", { type: "text", className: "LocalApacheModules_Filter", placeholder: "Filter modules\u2026", value: filter, onChange: (e) => setFilter(e.target.value), spellCheck: false }),
        react_1.default.createElement("h3", { className: "LocalApacheModules_Heading" },
            "Loaded (",
            loaded.length,
            ")"),
        react_1.default.createElement("div", { className: "LocalApacheModules_Grid" }, loaded.map(renderRow)),
        react_1.default.createElement("h3", { className: "LocalApacheModules_Heading" },
            "Available (",
            available.length,
            ")"),
        react_1.default.createElement("div", { className: "LocalApacheModules_Grid" }, available.map(renderRow)),
        react_1.default.createElement("p", { className: "LocalApacheModules_Footnote" },
            "Toggles edit this site's ",
            react_1.default.createElement("code", null, "conf/apache/modules.conf.hbs"),
            " (comment/uncomment \u2014 nothing is deleted). Modules marked \u201Crequired by Local\u201D are referenced by the generated Apache configuration; \u201Ctemplate-managed\u201D lines sit inside Handlebars conditionals.")));
};
exports.default = ApacheModulesPanel;
//# sourceMappingURL=ApacheModulesPanel.js.map