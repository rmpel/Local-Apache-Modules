"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const react_1 = __importDefault(require("react"));
const ApacheModulesPanel_1 = __importDefault(require("./ApacheModulesPanel"));
const STYLE_ID = 'local-apache-modules-styles';
// tsc has no SCSS pipeline, so the panel styles are injected directly.
const injectStyles = () => {
    if (document.getElementById(STYLE_ID)) {
        return;
    }
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
		.LocalApacheModules_Pane { padding: 20px 25px; overflow-y: auto; height: 100%; }
		.LocalApacheModules_RestartBar { display: flex; align-items: center; justify-content: space-between; gap: 12px;
			background: #fdf6e3; border: 1px solid #e8d9a0; border-radius: 4px; padding: 10px 14px; margin-bottom: 14px; }
		.LocalApacheModules_Filter { width: 100%; margin-bottom: 10px; }
		.LocalApacheModules_Heading { margin: 14px 0 8px; font-size: 13px; text-transform: uppercase; letter-spacing: 0.05em; color: #7f8285; }
		.LocalApacheModules_Grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 4px 16px; }
		.LocalApacheModules_Row { display: flex; align-items: center; gap: 8px; padding: 3px 0; cursor: pointer; }
		.LocalApacheModules_Row--locked { opacity: 0.55; cursor: default; }
		.LocalApacheModules_Name { font-family: monospace; font-size: 12px; }
		.LocalApacheModules_Badge { font-size: 10px; color: #7f8285; border: 1px solid currentColor; border-radius: 3px; padding: 0 4px; white-space: nowrap; }
		.LocalApacheModules_Footnote { margin-top: 18px; font-size: 11px; color: #7f8285; }
	`;
    document.head.appendChild(style);
};
function default_1(context) {
    const { hooks } = context;
    injectStyles();
    // A per-site Tools panel; the menu item only appears for apache sites.
    hooks.addFilter('siteInfoToolsItem', (items, extra) => {
        var _a, _b;
        const site = (_a = extra === null || extra === void 0 ? void 0 : extra.routeChildrenProps) === null || _a === void 0 ? void 0 : _a.site;
        if (!((_b = site === null || site === void 0 ? void 0 : site.services) === null || _b === void 0 ? void 0 : _b.apache)) {
            return items;
        }
        return [
            ...items,
            {
                path: '/localApacheModules',
                menuItem: 'Apache Modules',
                render: () => react_1.default.createElement(ApacheModulesPanel_1.default, { site: site }),
            },
        ];
    });
}
exports.default = default_1;
//# sourceMappingURL=renderer.js.map