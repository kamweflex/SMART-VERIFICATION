const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/AuthPage-BNvku9Kk.js","assets/rolldown-runtime-nwr4M8im.js","assets/charts-vendor-m2t8yCsf.js","assets/icons-vendor-CyiyARPW.js","assets/react-vendor-BiK9FxCO.js","assets/CustomerPortal-Dj2vrCaJ.js","assets/NotificationBellMenu-Bz5-Ztuf.js","assets/AdminConsole-CUXeUlRP.js"])))=>i.map(i=>d[i]);
import { r as __toESM } from "./rolldown-runtime-nwr4M8im.js";
import { n as require_client, t as require_jsx_runtime } from "./react-vendor-BiK9FxCO.js";
import { l as require_react } from "./charts-vendor-m2t8yCsf.js";
import { H as FileCheck2, M as LoaderCircle, O as Menu, T as Phone, _ as ShieldCheck, h as Smartphone, i as Wallet, j as Lock, k as Mail, lt as ArrowRight, n as X, q as Download, r as WifiOff, rt as ChevronDown } from "./icons-vendor-CyiyARPW.js";
// \0vite/modulepreload-polyfill.js
(function polyfill() {
	const relList = document.createElement("link").relList;
	if (relList && relList.supports && relList.supports("modulepreload")) return;
	for (const link of document.querySelectorAll("link[rel=\"modulepreload\"]")) processPreload(link);
	new MutationObserver((mutations) => {
		for (const mutation of mutations) {
			if (mutation.type !== "childList") continue;
			for (const node of mutation.addedNodes) if (node.tagName === "LINK" && node.rel === "modulepreload") processPreload(node);
		}
	}).observe(document, {
		childList: true,
		subtree: true
	});
	function getFetchOpts(link) {
		const fetchOpts = {};
		if (link.integrity) fetchOpts.integrity = link.integrity;
		if (link.referrerPolicy) fetchOpts.referrerPolicy = link.referrerPolicy;
		if (link.crossOrigin === "use-credentials") fetchOpts.credentials = "include";
		else if (link.crossOrigin === "anonymous") fetchOpts.credentials = "omit";
		else fetchOpts.credentials = "same-origin";
		return fetchOpts;
	}
	function processPreload(link) {
		if (link.ep) return;
		link.ep = true;
		const fetchOpts = getFetchOpts(link);
		fetch(link.href, fetchOpts);
	}
})();
// \0vite/preload-helper.js
var import_client = require_client();
var scriptRel = "modulepreload";
var assetsURL = function(dep) {
	return "/" + dep;
};
var seen = {};
var failedCssLinks = {};
var isCssPreloadUrl = function isCssPreloadUrl(url) {
	return url.pathname.endsWith(".css");
};
var preloadOnce = function preloadOnce(seen, href, preload) {
	if (href in seen) return seen[href];
	const promise = preload();
	if (!promise) {
		seen[href] = void 0;
		return;
	}
	const preloadPromise = promise.then(() => {
		seen[href] = void 0;
	}, (err) => {
		delete seen[href];
		throw err;
	});
	seen[href] = preloadPromise;
	return preloadPromise;
};
var __vitePreload = function preload(baseModule, deps, importerUrl) {
	let promise = Promise.resolve();
	if (deps && deps.length > 0) {
		let preloadedHrefs;
		const cspNonceMeta = document.querySelector("meta[property=csp-nonce]");
		const cspNonce = cspNonceMeta?.nonce || cspNonceMeta?.getAttribute("nonce");
		function allSettled(promises) {
			return Promise.all(promises.map((p) => Promise.resolve(p).then((value) => ({
				status: "fulfilled",
				value
			}), (reason) => ({
				status: "rejected",
				reason
			}))));
		}
		function importMetaResolve(specifier) {
			if (import.meta.resolve) return new URL(import.meta.resolve(specifier));
			return new URL(
				specifier,
				/** #__KEEP__ */
				import.meta.url
			);
		}
		promise = allSettled(deps.map((depString) => {
			depString = assetsURL(depString, importerUrl);
			const dep = importMetaResolve(depString);
			const isCss = isCssPreloadUrl(dep);
			return preloadOnce(seen, dep.href, () => {
				if (preloadedHrefs === void 0) {
					preloadedHrefs = {
						all: /* @__PURE__ */ new Set(),
						styles: /* @__PURE__ */ new Set()
					};
					const links = document.getElementsByTagName("link");
					for (let i = links.length - 1; i >= 0; i--) {
						const link = links[i];
						preloadedHrefs.all.add(link.href);
						if (link.rel === "stylesheet") preloadedHrefs.styles.add(link.href);
					}
				}
				const preloadedHrefSet = isCss ? preloadedHrefs.styles : preloadedHrefs.all;
				const failedCssLink = isCss ? failedCssLinks[dep.href] : void 0;
				if (!failedCssLink && preloadedHrefSet.has(dep.href)) return;
				const link = document.createElement("link");
				link.rel = isCss ? "stylesheet" : scriptRel;
				if (!isCss) link.as = "script";
				link.crossOrigin = "";
				link.href = dep.href;
				if (cspNonce) link.setAttribute("nonce", cspNonce);
				if (failedCssLink) delete failedCssLinks[dep.href];
				if (failedCssLink?.isConnected) failedCssLink.replaceWith(link);
				else document.head.appendChild(link);
				if (isCss) return new Promise((res, rej) => {
					const handleSettle = (e) => {
						link.removeEventListener("load", handleSettle);
						link.removeEventListener("error", handleSettle);
						if (e.type === "error") {
							failedCssLinks[dep.href] = link;
							rej(/* @__PURE__ */ new Error(`Unable to preload CSS for ${dep}`));
						} else res(e);
					};
					link.addEventListener("load", handleSettle);
					link.addEventListener("error", handleSettle);
				});
			});
		}).filter((p) => p !== void 0));
	}
	function handlePreloadError(err) {
		const e = new Event("vite:preloadError", { cancelable: true });
		e.payload = err;
		window.dispatchEvent(e);
		if (!e.defaultPrevented) throw err;
	}
	return promise.then((res) => {
		for (const item of res || []) {
			if (item.status !== "rejected") continue;
			handlePreloadError(item.reason);
		}
		return baseModule().catch(handlePreloadError);
	});
};
// ../../@vite-plugin-pwa/virtual:pwa-register
var auto = true;
var autoDestroy = false;
function registerSW(options = {}) {
	const { immediate = false, onNeedReload, onNeedRefresh, onOfflineReady, onRegistered, onRegisteredSW, onRegisterError } = options;
	let wb;
	let registerPromise;
	let sendSkipWaitingMessage;
	const updateServiceWorker = async (_reloadPage = true) => {
		await registerPromise;
		if (!auto) sendSkipWaitingMessage?.();
	};
	async function register() {
		if ("serviceWorker" in navigator) {
			wb = await __vitePreload(async () => {
				const { Workbox } = await import("./workbox-window.prod.es5-CzJxx9q2.js");
				return { Workbox };
			}, []).then(({ Workbox }) => {
				return new Workbox("/sw.js", {
					scope: "/",
					type: "classic"
				});
			}).catch((e) => {
				onRegisterError?.(e);
			});
			if (!wb) return;
			sendSkipWaitingMessage = () => {
				wb?.messageSkipWaiting();
			};
			if (!autoDestroy) {
				if (auto) {
					wb.addEventListener("activated", (event) => {
						if (event.isUpdate || event.isExternal) {
							if (onNeedReload) onNeedReload();
							else window.location.reload();
						}
					});
					wb.addEventListener("installed", (event) => {
						if (!event.isUpdate) onOfflineReady?.();
					});
				} else {
					let onNeedRefreshCalled = false;
					const showSkipWaitingPrompt = () => {
						onNeedRefreshCalled = true;
						wb?.addEventListener("controlling", (event) => {
							if (event.isUpdate) {
								if (onNeedReload) onNeedReload();
								else window.location.reload();
							}
						});
						onNeedRefresh?.();
					};
					wb.addEventListener("installed", (event) => {
						if (typeof event.isUpdate === "undefined") {
							if (typeof event.isExternal !== "undefined") {
								if (event.isExternal) showSkipWaitingPrompt();
								else !onNeedRefreshCalled && onOfflineReady?.();
							} else !onNeedRefreshCalled && onOfflineReady?.();
						} else if (!event.isUpdate) onOfflineReady?.();
					});
					wb.addEventListener("waiting", showSkipWaitingPrompt);
				}
			}
			wb.register({ immediate }).then((r) => {
				if (onRegisteredSW) onRegisteredSW("/sw.js", r);
				else onRegistered?.(r);
			}).catch((e) => {
				onRegisterError?.(e);
			});
		}
	}
	registerPromise = register();
	return updateServiceWorker;
}
// node_modules/@capacitor/core/dist/index.js
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
/*! Capacitor: https://capacitorjs.com/ - MIT License */
var ExceptionCode;
(function(ExceptionCode) {
	/**
	* API is not implemented.
	*
	* This usually means the API can't be used because it is not implemented for
	* the current platform.
	*/
	ExceptionCode["Unimplemented"] = "UNIMPLEMENTED";
	/**
	* API is not available.
	*
	* This means the API can't be used right now because:
	*   - it is currently missing a prerequisite, such as network connectivity
	*   - it requires a particular platform or browser version
	*/
	ExceptionCode["Unavailable"] = "UNAVAILABLE";
})(ExceptionCode || (ExceptionCode = {}));
var CapacitorException = class extends Error {
	constructor(message, code, data) {
		super(message);
		this.message = message;
		this.code = code;
		this.data = data;
	}
};
var getPlatformId = (win) => {
	var _a, _b;
	if (win === null || win === void 0 ? void 0 : win.androidBridge) return "android";
	else if ((_b = (_a = win === null || win === void 0 ? void 0 : win.webkit) === null || _a === void 0 ? void 0 : _a.messageHandlers) === null || _b === void 0 ? void 0 : _b.bridge) return "ios";
	else return "web";
};
var createCapacitor = (win) => {
	const capCustomPlatform = win.CapacitorCustomPlatform || null;
	const cap = win.Capacitor || {};
	const Plugins = cap.Plugins = cap.Plugins || {};
	const getPlatform = () => {
		return capCustomPlatform !== null ? capCustomPlatform.name : getPlatformId(win);
	};
	const isNativePlatform = () => getPlatform() !== "web";
	const isPluginAvailable = (pluginName) => {
		const plugin = registeredPlugins.get(pluginName);
		if (plugin === null || plugin === void 0 ? void 0 : plugin.platforms.has(getPlatform())) return true;
		if (getPluginHeader(pluginName)) return true;
		return false;
	};
	const getPluginHeader = (pluginName) => {
		var _a;
		return (_a = cap.PluginHeaders) === null || _a === void 0 ? void 0 : _a.find((h) => h.name === pluginName);
	};
	const handleError = (err) => win.console.error(err);
	const registeredPlugins = /* @__PURE__ */ new Map();
	const registerPlugin = (pluginName, jsImplementations = {}) => {
		const registeredPlugin = registeredPlugins.get(pluginName);
		if (registeredPlugin) {
			console.warn(`Capacitor plugin "${pluginName}" already registered. Cannot register plugins twice.`);
			return registeredPlugin.proxy;
		}
		const platform = getPlatform();
		const pluginHeader = getPluginHeader(pluginName);
		let jsImplementation;
		const loadPluginImplementation = async () => {
			if (!jsImplementation && platform in jsImplementations) jsImplementation = typeof jsImplementations[platform] === "function" ? jsImplementation = await jsImplementations[platform]() : jsImplementation = jsImplementations[platform];
			else if (capCustomPlatform !== null && !jsImplementation && "web" in jsImplementations) jsImplementation = typeof jsImplementations["web"] === "function" ? jsImplementation = await jsImplementations["web"]() : jsImplementation = jsImplementations["web"];
			return jsImplementation;
		};
		const createPluginMethod = (impl, prop) => {
			var _a, _b;
			if (pluginHeader) {
				const methodHeader = pluginHeader === null || pluginHeader === void 0 ? void 0 : pluginHeader.methods.find((m) => prop === m.name);
				if (methodHeader) {
					if (methodHeader.rtype === "promise") return (options) => cap.nativePromise(pluginName, prop.toString(), options);
					else return (options, callback) => cap.nativeCallback(pluginName, prop.toString(), options, callback);
				} else if (impl) return (_a = impl[prop]) === null || _a === void 0 ? void 0 : _a.bind(impl);
			} else if (impl) return (_b = impl[prop]) === null || _b === void 0 ? void 0 : _b.bind(impl);
			else throw new CapacitorException(`"${pluginName}" plugin is not implemented on ${platform}`, ExceptionCode.Unimplemented);
		};
		const createPluginMethodWrapper = (prop) => {
			let remove;
			const wrapper = (...args) => {
				const p = loadPluginImplementation().then((impl) => {
					const fn = createPluginMethod(impl, prop);
					if (fn) {
						const p = fn(...args);
						remove = p === null || p === void 0 ? void 0 : p.remove;
						return p;
					} else throw new CapacitorException(`"${pluginName}.${prop}()" is not implemented on ${platform}`, ExceptionCode.Unimplemented);
				});
				if (prop === "addListener") p.remove = async () => remove();
				return p;
			};
			wrapper.toString = () => `${prop.toString()}() { [capacitor code] }`;
			Object.defineProperty(wrapper, "name", {
				value: prop,
				writable: false,
				configurable: false
			});
			return wrapper;
		};
		const addListener = createPluginMethodWrapper("addListener");
		const removeListener = createPluginMethodWrapper("removeListener");
		const addListenerNative = (eventName, callback) => {
			const call = addListener({ eventName }, callback);
			const remove = async () => {
				const callbackId = await call;
				removeListener({
					eventName,
					callbackId
				}, callback);
			};
			const p = new Promise((resolve) => call.then(() => resolve({ remove })));
			p.remove = async () => {
				console.warn(`Using addListener() without 'await' is deprecated.`);
				await remove();
			};
			return p;
		};
		const proxy = new Proxy({}, { get(_, prop) {
			switch (prop) {
				case "$$typeof": return;
				case "toJSON": return () => ({});
				case "addListener": return pluginHeader ? addListenerNative : addListener;
				case "removeListener": return removeListener;
				default: return createPluginMethodWrapper(prop);
			}
		} });
		Plugins[pluginName] = proxy;
		registeredPlugins.set(pluginName, {
			name: pluginName,
			proxy,
			platforms: /* @__PURE__ */ new Set([...Object.keys(jsImplementations), ...pluginHeader ? [platform] : []])
		});
		return proxy;
	};
	if (!cap.convertFileSrc) cap.convertFileSrc = (filePath) => filePath;
	cap.getPlatform = getPlatform;
	cap.handleError = handleError;
	cap.isNativePlatform = isNativePlatform;
	cap.isPluginAvailable = isPluginAvailable;
	cap.registerPlugin = registerPlugin;
	cap.Exception = CapacitorException;
	cap.DEBUG = !!cap.DEBUG;
	cap.isLoggingEnabled = !!cap.isLoggingEnabled;
	return cap;
};
var initCapacitorGlobal = (win) => win.Capacitor = createCapacitor(win);
var Capacitor = /*#__PURE__*/ initCapacitorGlobal(typeof globalThis !== "undefined" ? globalThis : typeof self !== "undefined" ? self : typeof window !== "undefined" ? window : typeof global !== "undefined" ? global : {});
var registerPlugin = Capacitor.registerPlugin;
/**
* Base class web plugins should extend.
*/
var WebPlugin = class {
	constructor() {
		this.listeners = {};
		this.retainedEventArguments = {};
		this.windowListeners = {};
	}
	addListener(eventName, listenerFunc) {
		let firstListener = false;
		if (!this.listeners[eventName]) {
			this.listeners[eventName] = [];
			firstListener = true;
		}
		this.listeners[eventName].push(listenerFunc);
		const windowListener = this.windowListeners[eventName];
		if (windowListener && !windowListener.registered) this.addWindowListener(windowListener);
		if (firstListener) this.sendRetainedArgumentsForEvent(eventName);
		const remove = async () => this.removeListener(eventName, listenerFunc);
		return Promise.resolve({ remove });
	}
	async removeAllListeners() {
		this.listeners = {};
		for (const listener in this.windowListeners) this.removeWindowListener(this.windowListeners[listener]);
		this.windowListeners = {};
	}
	notifyListeners(eventName, data, retainUntilConsumed) {
		const listeners = this.listeners[eventName];
		if (!listeners) {
			if (retainUntilConsumed) {
				let args = this.retainedEventArguments[eventName];
				if (!args) args = [];
				args.push(data);
				this.retainedEventArguments[eventName] = args;
			}
			return;
		}
		listeners.forEach((listener) => listener(data));
	}
	hasListeners(eventName) {
		var _a;
		return !!((_a = this.listeners[eventName]) === null || _a === void 0 ? void 0 : _a.length);
	}
	registerWindowListener(windowEventName, pluginEventName) {
		this.windowListeners[pluginEventName] = {
			registered: false,
			windowEventName,
			pluginEventName,
			handler: (event) => {
				this.notifyListeners(pluginEventName, event);
			}
		};
	}
	unimplemented(msg = "not implemented") {
		return new Capacitor.Exception(msg, ExceptionCode.Unimplemented);
	}
	unavailable(msg = "not available") {
		return new Capacitor.Exception(msg, ExceptionCode.Unavailable);
	}
	async removeListener(eventName, listenerFunc) {
		const listeners = this.listeners[eventName];
		if (!listeners) return;
		const index = listeners.indexOf(listenerFunc);
		this.listeners[eventName].splice(index, 1);
		if (!this.listeners[eventName].length) this.removeWindowListener(this.windowListeners[eventName]);
	}
	addWindowListener(handle) {
		window.addEventListener(handle.windowEventName, handle.handler);
		handle.registered = true;
	}
	removeWindowListener(handle) {
		if (!handle) return;
		window.removeEventListener(handle.windowEventName, handle.handler);
		handle.registered = false;
	}
	sendRetainedArgumentsForEvent(eventName) {
		const args = this.retainedEventArguments[eventName];
		if (!args) return;
		delete this.retainedEventArguments[eventName];
		args.forEach((arg) => {
			this.notifyListeners(eventName, arg);
		});
	}
};
/******** END WEB VIEW PLUGIN ********/
/******** COOKIES PLUGIN ********/
/**
* Safely web encode a string value (inspired by js-cookie)
* @param str The string value to encode
*/
var encode = (str) => encodeURIComponent(str).replace(/%(2[346B]|5E|60|7C)/g, decodeURIComponent).replace(/[()]/g, escape);
/**
* Safely web decode a string value (inspired by js-cookie)
* @param str The string value to decode
*/
var decode = (str) => str.replace(/(%[\dA-F]{2})+/gi, decodeURIComponent);
var CapacitorCookiesPluginWeb = class extends WebPlugin {
	async getCookies() {
		const cookies = document.cookie;
		const cookieMap = {};
		cookies.split(";").forEach((cookie) => {
			if (cookie.length <= 0) return;
			let [key, value] = cookie.replace(/=/, "CAP_COOKIE").split("CAP_COOKIE");
			key = decode(key).trim();
			value = decode(value).trim();
			cookieMap[key] = value;
		});
		return cookieMap;
	}
	async setCookie(options) {
		try {
			const encodedKey = encode(options.key);
			const encodedValue = encode(options.value);
			const expires = options.expires ? `; expires=${options.expires.replace("expires=", "")}` : "";
			const path = (options.path || "/").replace("path=", "");
			const domain = options.url != null && options.url.length > 0 ? `domain=${options.url}` : "";
			document.cookie = `${encodedKey}=${encodedValue || ""}${expires}; path=${path}; ${domain};`;
		} catch (error) {
			return Promise.reject(error);
		}
	}
	async deleteCookie(options) {
		try {
			document.cookie = `${options.key}=; Max-Age=0`;
		} catch (error) {
			return Promise.reject(error);
		}
	}
	async clearCookies() {
		try {
			const cookies = document.cookie.split(";") || [];
			for (const cookie of cookies) document.cookie = cookie.replace(/^ +/, "").replace(/=.*/, `=;expires=${(/* @__PURE__ */ new Date()).toUTCString()};path=/`);
		} catch (error) {
			return Promise.reject(error);
		}
	}
	async clearAllCookies() {
		try {
			await this.clearCookies();
		} catch (error) {
			return Promise.reject(error);
		}
	}
};
registerPlugin("CapacitorCookies", { web: () => new CapacitorCookiesPluginWeb() });
/**
* Read in a Blob value and return it as a base64 string
* @param blob The blob value to convert to a base64 string
*/
var readBlobAsBase64 = async (blob) => new Promise((resolve, reject) => {
	const reader = new FileReader();
	reader.onload = () => {
		const base64String = reader.result;
		resolve(base64String.indexOf(",") >= 0 ? base64String.split(",")[1] : base64String);
	};
	reader.onerror = (error) => reject(error);
	reader.readAsDataURL(blob);
});
/**
* Normalize an HttpHeaders map by lowercasing all of the values
* @param headers The HttpHeaders object to normalize
*/
var normalizeHttpHeaders = (headers = {}) => {
	const originalKeys = Object.keys(headers);
	return Object.keys(headers).map((k) => k.toLocaleLowerCase()).reduce((acc, key, index) => {
		acc[key] = headers[originalKeys[index]];
		return acc;
	}, {});
};
/**
* Builds a string of url parameters that
* @param params A map of url parameters
* @param shouldEncode true if you should encodeURIComponent() the values (true by default)
*/
var buildUrlParams = (params, shouldEncode = true) => {
	if (!params) return null;
	return Object.entries(params).reduce((accumulator, entry) => {
		const [key, value] = entry;
		let encodedValue;
		let item;
		if (Array.isArray(value)) {
			item = "";
			value.forEach((str) => {
				encodedValue = shouldEncode ? encodeURIComponent(str) : str;
				item += `${key}=${encodedValue}&`;
			});
			item.slice(0, -1);
		} else {
			encodedValue = shouldEncode ? encodeURIComponent(value) : value;
			item = `${key}=${encodedValue}`;
		}
		return `${accumulator}&${item}`;
	}, "").substr(1);
};
/**
* Build the RequestInit object based on the options passed into the initial request
* @param options The Http plugin options
* @param extra Any extra RequestInit values
*/
var buildRequestInit = (options, extra = {}) => {
	const output = Object.assign({
		method: options.method || "GET",
		headers: options.headers
	}, extra);
	const type = normalizeHttpHeaders(options.headers)["content-type"] || "";
	if (typeof options.data === "string") output.body = options.data;
	else if (type.includes("application/x-www-form-urlencoded")) {
		const params = new URLSearchParams();
		for (const [key, value] of Object.entries(options.data || {})) params.set(key, value);
		output.body = params.toString();
	} else if (type.includes("multipart/form-data") || options.data instanceof FormData) {
		const form = new FormData();
		if (options.data instanceof FormData) options.data.forEach((value, key) => {
			form.append(key, value);
		});
		else for (const key of Object.keys(options.data)) form.append(key, options.data[key]);
		output.body = form;
		const headers = new Headers(output.headers);
		headers.delete("content-type");
		output.headers = headers;
	} else if (type.includes("application/json") || typeof options.data === "object") output.body = JSON.stringify(options.data);
	return output;
};
var CapacitorHttpPluginWeb = class extends WebPlugin {
	/**
	* Perform an Http request given a set of options
	* @param options Options to build the HTTP request
	*/
	async request(options) {
		const requestInit = buildRequestInit(options, options.webFetchExtra);
		const urlParams = buildUrlParams(options.params, options.shouldEncodeUrlParams);
		const url = urlParams ? `${options.url}?${urlParams}` : options.url;
		const response = await fetch(url, requestInit);
		const contentType = response.headers.get("content-type") || "";
		let { responseType = "text" } = response.ok ? options : {};
		if (contentType.includes("application/json")) responseType = "json";
		let data;
		let blob;
		switch (responseType) {
			case "arraybuffer":
			case "blob":
				blob = await response.blob();
				data = await readBlobAsBase64(blob);
				break;
			case "json":
				data = await response.json();
				break;
			default: data = await response.text();
		}
		const headers = {};
		response.headers.forEach((value, key) => {
			headers[key] = value;
		});
		return {
			data,
			headers,
			status: response.status,
			url: response.url
		};
	}
	/**
	* Perform an Http GET request given a set of options
	* @param options Options to build the HTTP request
	*/
	async get(options) {
		return this.request(Object.assign(Object.assign({}, options), { method: "GET" }));
	}
	/**
	* Perform an Http POST request given a set of options
	* @param options Options to build the HTTP request
	*/
	async post(options) {
		return this.request(Object.assign(Object.assign({}, options), { method: "POST" }));
	}
	/**
	* Perform an Http PUT request given a set of options
	* @param options Options to build the HTTP request
	*/
	async put(options) {
		return this.request(Object.assign(Object.assign({}, options), { method: "PUT" }));
	}
	/**
	* Perform an Http PATCH request given a set of options
	* @param options Options to build the HTTP request
	*/
	async patch(options) {
		return this.request(Object.assign(Object.assign({}, options), { method: "PATCH" }));
	}
	/**
	* Perform an Http DELETE request given a set of options
	* @param options Options to build the HTTP request
	*/
	async delete(options) {
		return this.request(Object.assign(Object.assign({}, options), { method: "DELETE" }));
	}
};
registerPlugin("CapacitorHttp", { web: () => new CapacitorHttpPluginWeb() });
// node_modules/@capacitor/app/dist/esm/index.js
var App$1 = registerPlugin("App", { web: () => __vitePreload(() => import("./web-BHVMAMCp.js").then((m) => new m.AppWeb()), []) });
// src/hooks/usePWAInstall.ts
function usePWAInstall() {
	const [deferredPrompt, setDeferredPrompt] = import_react.useState(null);
	const [isInstalled, setIsInstalled] = import_react.useState(false);
	const [isIOS, setIsIOS] = import_react.useState(false);
	import_react.useEffect(() => {
		const isStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
		setIsInstalled(isStandalone);
		const userAgent = window.navigator.userAgent.toLowerCase();
		setIsIOS(/iphone|ipad|ipod/.test(userAgent));
		const handleBeforeInstallPrompt = (e) => {
			e.preventDefault();
			setDeferredPrompt(e);
		};
		const handleAppInstalled = () => {
			setIsInstalled(true);
			setDeferredPrompt(null);
		};
		window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
		window.addEventListener("appinstalled", handleAppInstalled);
		return () => {
			window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
			window.removeEventListener("appinstalled", handleAppInstalled);
		};
	}, []);
	const install = async () => {
		if (!deferredPrompt) return false;
		await deferredPrompt.prompt();
		const { outcome } = await deferredPrompt.userChoice;
		if (outcome === "accepted") {
			setIsInstalled(true);
			setDeferredPrompt(null);
			return true;
		}
		return false;
	};
	return {
		isInstallable: Boolean(deferredPrompt),
		isInstalled,
		isIOS,
		install
	};
}
function useOnlineStatus() {
	const [isOnline, setIsOnline] = import_react.useState(typeof navigator !== "undefined" ? navigator.onLine : true);
	import_react.useEffect(() => {
		const on = () => setIsOnline(true);
		const off = () => setIsOnline(false);
		window.addEventListener("online", on);
		window.addEventListener("offline", off);
		return () => {
			window.removeEventListener("online", on);
			window.removeEventListener("offline", off);
		};
	}, []);
	return isOnline;
}
// src/components/PWAInstallButton.tsx
var import_jsx_runtime = require_jsx_runtime();
var PWAInstallButton = ({ variant = "light", className = "" }) => {
	const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
	const [showIOSGuide, setShowIOSGuide] = import_react.useState(false);
	if (isInstalled) return null;
	const baseStyles = variant === "sidebar" ? "w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border border-slate-700 text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0" : variant === "dark" ? "inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-white/25 text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0" : "inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0";
	if (isInstallable) return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
		type: "button",
		onClick: install,
		className: `${baseStyles} ${className}`,
		children: [/* @__PURE__ */ import_jsx_runtime.jsx(Download, { className: "w-3.5 h-3.5" }), "Install App"]
	});
	if (isIOS) return /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
		type: "button",
		onClick: () => setShowIOSGuide(true),
		className: `${baseStyles} ${className}`,
		children: [/* @__PURE__ */ import_jsx_runtime.jsx(Download, { className: "w-3.5 h-3.5" }), "Install App"]
	}), showIOSGuide && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
		className: "fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4",
		children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			className: "w-full max-w-sm rounded-xl bg-white p-6 text-slate-900 shadow-xl border border-slate-200",
			children: [
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-start justify-between gap-4",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
						className: "text-base font-semibold font-display",
						children: "Install on iPhone or iPad"
					}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
						type: "button",
						onClick: () => setShowIOSGuide(false),
						"aria-label": "Close install guide",
						className: "p-1 text-slate-500 hover:text-slate-900",
						children: /* @__PURE__ */ import_jsx_runtime.jsx(X, { className: "w-4 h-4" })
					})]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("ol", {
					className: "mt-3 space-y-2 text-sm text-slate-600 list-decimal list-inside",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("li", { children: [
							"Tap the ",
							/* @__PURE__ */ import_jsx_runtime.jsx("strong", { children: "Share" }),
							" button in the Safari toolbar."
						] }),
						/* @__PURE__ */ import_jsx_runtime.jsxs("li", { children: [
							"Scroll down and tap ",
							/* @__PURE__ */ import_jsx_runtime.jsx("strong", { children: "Add to Home Screen" }),
							"."
						] }),
						/* @__PURE__ */ import_jsx_runtime.jsxs("li", { children: [
							"Tap ",
							/* @__PURE__ */ import_jsx_runtime.jsx("strong", { children: "Add" }),
							" to launch SmartVarfy like an app."
						] })
					]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsx("button", {
					type: "button",
					onClick: () => setShowIOSGuide(false),
					className: "mt-5 w-full rounded-lg bg-[#0B172A] py-2.5 text-sm font-medium text-white hover:bg-[#112240]",
					children: "Done"
				})
			]
		})
	})] });
	return null;
};
var OfflineIndicator = () => {
	if (useOnlineStatus()) return null;
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-700 px-3.5 py-2 text-xs font-medium text-white shadow-lg",
		children: [/* @__PURE__ */ import_jsx_runtime.jsx(WifiOff, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Offline mode — cached interface shown" })]
	});
};
// src/components/ToastHost.tsx
var ToastHost = () => null;
// src/components/WhatsAppButton.tsx
var WHATSAPP_HREF = `https://wa.me/2348137663316?text=${encodeURIComponent("Hello SmartVarfy Support, I need assistance.")}`;
var WhatsAppButton = ({ liftForMobileNav = false }) => {
	return /* @__PURE__ */ import_jsx_runtime.jsx("a", {
		href: WHATSAPP_HREF,
		target: "_blank",
		rel: "noopener noreferrer",
		"aria-label": "Chat with SmartVarfy on WhatsApp (+2348137663316)",
		title: "Chat on WhatsApp",
		className: `no-print fixed ${liftForMobileNav ? "bottom-20 lg:bottom-5" : "bottom-5"} right-4 z-40 w-9 h-9 rounded-full bg-[#25D366] hover:bg-[#1FB858] text-white shadow-md hover:shadow-lg flex items-center justify-center transition-transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-[#25D366]/50`,
		children: /* @__PURE__ */ import_jsx_runtime.jsx("svg", {
			className: "w-5 h-5",
			viewBox: "0 0 24 24",
			fill: "currentColor",
			"aria-hidden": "true",
			children: /* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2zm0 18.15c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.22 8.22 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.24-8.24 2.2 0 4.27.86 5.82 2.42a8.18 8.18 0 0 1 2.41 5.83c.01 4.54-3.69 8.23-8.22 8.23zm4.52-6.16c-.25-.12-1.47-.72-1.7-.81-.23-.08-.39-.12-.56.12-.17.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.12-.14.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.23.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.11-.22-.17-.47-.29z" })
		})
	});
};
// src/lib/buttonActivity.ts
var CLIENT_NOTIF_STORAGE_KEY = "sv_client_notifications_v1";
var MAX_CLIENT_NOTIFS = 40;
var toastListeners = /* @__PURE__ */ new Set();
var notifListeners = /* @__PURE__ */ new Set();
var toastList = [];
var clientNotifications = loadStoredNotifications();
var toastSeq = 0;
var lastSuccessToastAt = 0;
var lastToastText = "";
var lastToastAt = 0;
function defaultTitle(kind) {
	switch (kind) {
		case "success": return "Success";
		case "error": return "Notice";
		case "warning": return "Attention";
		default: return "Update";
	}
}
function loadStoredNotifications() {
	if (typeof window === "undefined") return [];
	try {
		const raw = window.sessionStorage.getItem(CLIENT_NOTIF_STORAGE_KEY);
		if (!raw) return [];
		const parsed = JSON.parse(raw);
		if (!Array.isArray(parsed)) return [];
		return parsed.filter((item) => item && typeof item.id === "string" && typeof item.message === "string" && typeof item.title === "string" && typeof item.createdAt === "string").slice(0, MAX_CLIENT_NOTIFS);
	} catch {
		return [];
	}
}
function emitNotifications() {
	const snapshot = [...clientNotifications];
	for (const listener of notifListeners) listener(snapshot);
}
function emitToasts() {
	const snapshot = [...toastList];
	for (const listener of toastListeners) listener(snapshot);
}
function dismissToast(id) {
	const next = toastList.filter((t) => t.id !== id);
	if (next.length !== toastList.length) {
		toastList = next;
		emitToasts();
	}
}
var lastInteractedButton = null;
var lastInteractedAt = 0;
var listenersInstalled = false;
var activeInlineNoticeEl = null;
var activeInlineTimer = null;
var activeCounts = /* @__PURE__ */ new WeakMap();
function isValidTargetButton(el) {
	if (typeof HTMLButtonElement === "undefined" || !(el instanceof Element)) return null;
	const btn = el.closest("button");
	if (!btn || !(btn instanceof HTMLButtonElement)) return null;
	if (btn.dataset.noSpinner === "true") return null;
	return btn;
}
function recordButton(btn) {
	if (!btn || !btn.isConnected) return;
	lastInteractedButton = btn;
	lastInteractedAt = Date.now();
}
function installButtonActivityListeners() {
	if (typeof document === "undefined" || listenersInstalled) return () => {};
	listenersInstalled = true;
	const onPointerOrClick = (ev) => {
		const btn = isValidTargetButton(ev.target);
		if (btn) recordButton(btn);
	};
	const onSubmit = (ev) => {
		const submitEv = ev;
		if (submitEv.submitter instanceof HTMLButtonElement) {
			recordButton(submitEv.submitter);
			return;
		}
		const form = ev.target;
		if (form instanceof HTMLFormElement) {
			const submitBtn = form.querySelector("button[type=\"submit\"], button:not([type])");
			if (submitBtn) recordButton(submitBtn);
		}
	};
	const onKeyDown = (ev) => {
		if (ev.key === "Enter" || ev.key === " ") {
			const btn = isValidTargetButton(ev.target);
			if (btn) recordButton(btn);
		}
	};
	document.addEventListener("pointerdown", onPointerOrClick, true);
	document.addEventListener("click", onPointerOrClick, true);
	document.addEventListener("submit", onSubmit, true);
	document.addEventListener("keydown", onKeyDown, true);
	return () => {
		document.removeEventListener("pointerdown", onPointerOrClick, true);
		document.removeEventListener("click", onPointerOrClick, true);
		document.removeEventListener("submit", onSubmit, true);
		document.removeEventListener("keydown", onKeyDown, true);
		listenersInstalled = false;
	};
}
function pickFocusedButton(maxAgeMs = 1200) {
	if (typeof document === "undefined") return null;
	const now = Date.now();
	if (lastInteractedButton && lastInteractedButton.isConnected && now - lastInteractedAt <= maxAgeMs) return lastInteractedButton;
	if (document.activeElement instanceof HTMLButtonElement && document.activeElement.dataset.noSpinner !== "true" && document.activeElement.isConnected && now - lastInteractedAt <= maxAgeMs) return document.activeElement;
	return null;
}
function clearActiveInlineNotice() {
	if (activeInlineTimer !== null && typeof window !== "undefined") {
		window.clearTimeout(activeInlineTimer);
		activeInlineTimer = null;
	}
	if (activeInlineNoticeEl && activeInlineNoticeEl.parentNode) activeInlineNoticeEl.parentNode.removeChild(activeInlineNoticeEl);
	activeInlineNoticeEl = null;
}
function findInlineNoticeAnchor(btn) {
	const customSelector = btn.dataset.noticeAnchor;
	if (customSelector) {
		const customTarget = document.querySelector(customSelector);
		if (customTarget) return customTarget;
	}
	if (btn.closest("header, nav, aside")) return null;
	const parent = btn.parentElement;
	if (!parent) return btn;
	if (typeof window !== "undefined") {
		const parentStyle = window.getComputedStyle(parent);
		const isHorizontalFlex = (parentStyle.display === "flex" || parentStyle.display === "inline-flex") && parentStyle.flexDirection.startsWith("row");
		const isGrid = parentStyle.display === "grid" && parent.children.length > 1;
		if (isHorizontalFlex && parent.children.length > 1 || isGrid) return parent;
	}
	return btn;
}
function buildInlineIconSvg(kind) {
	const svgNS = "http://www.w3.org/2000/svg";
	const svg = document.createElementNS(svgNS, "svg");
	svg.setAttribute("viewBox", "0 0 24 24");
	svg.setAttribute("fill", "none");
	svg.setAttribute("stroke", "currentColor");
	svg.setAttribute("stroke-width", "2.2");
	svg.setAttribute("stroke-linecap", "round");
	svg.setAttribute("stroke-linejoin", "round");
	svg.classList.add("sv-inline-notice-icon");
	if (kind === "success") {
		const circle = document.createElementNS(svgNS, "circle");
		circle.setAttribute("cx", "12");
		circle.setAttribute("cy", "12");
		circle.setAttribute("r", "9");
		const path = document.createElementNS(svgNS, "path");
		path.setAttribute("d", "m9 12 2 2 4-4");
		svg.appendChild(circle);
		svg.appendChild(path);
	} else if (kind === "warning") {
		const path = document.createElementNS(svgNS, "path");
		path.setAttribute("d", "M12 9v4m0 4h.01M10.3 3.9 2.6 18a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z");
		svg.appendChild(path);
	} else if (kind === "error") {
		const circle = document.createElementNS(svgNS, "circle");
		circle.setAttribute("cx", "12");
		circle.setAttribute("cy", "12");
		circle.setAttribute("r", "9");
		const p1 = document.createElementNS(svgNS, "path");
		p1.setAttribute("d", "M12 8v4m0 4h.01");
		svg.appendChild(circle);
		svg.appendChild(p1);
	} else {
		const circle = document.createElementNS(svgNS, "circle");
		circle.setAttribute("cx", "12");
		circle.setAttribute("cy", "12");
		circle.setAttribute("r", "9");
		const p1 = document.createElementNS(svgNS, "path");
		p1.setAttribute("d", "M12 16v-4m0-4h.01");
		svg.appendChild(circle);
		svg.appendChild(p1);
	}
	return svg;
}
function renderInlineNoticeUnderButton(item) {
	if (typeof document === "undefined") return;
	const btn = pickFocusedButton(6e4);
	if (!btn) return;
	if (btn.dataset.inlineNotice === "custom") {
		clearActiveInlineNotice();
		return;
	}
	const anchor = findInlineNoticeAnchor(btn);
	if (!anchor || !anchor.parentNode) return;
	clearActiveInlineNotice();
	const wrap = document.createElement("div");
	wrap.className = `sv-inline-notice sv-inline-notice--${item.kind}`;
	wrap.setAttribute("role", item.kind === "error" ? "alert" : "status");
	wrap.setAttribute("aria-live", "polite");
	const icon = buildInlineIconSvg(item.kind);
	const body = document.createElement("div");
	body.className = "sv-inline-notice-body";
	if (item.title) {
		const titleEl = document.createElement("p");
		titleEl.className = "sv-inline-notice-title";
		titleEl.textContent = item.title;
		body.appendChild(titleEl);
	}
	const textEl = document.createElement("p");
	textEl.className = "sv-inline-notice-text";
	textEl.textContent = item.text;
	body.appendChild(textEl);
	const closeBtn = document.createElement("button");
	closeBtn.type = "button";
	closeBtn.className = "sv-inline-notice-close";
	closeBtn.dataset.noSpinner = "true";
	closeBtn.setAttribute("aria-label", "Dismiss notification");
	closeBtn.textContent = "×";
	closeBtn.addEventListener("click", () => {
		clearActiveInlineNotice();
	});
	wrap.appendChild(icon);
	wrap.appendChild(body);
	wrap.appendChild(closeBtn);
	anchor.insertAdjacentElement("afterend", wrap);
	activeInlineNoticeEl = wrap;
	const hideAfterMs = item.kind === "error" ? 9e3 : item.kind === "warning" ? 8e3 : 6e3;
	activeInlineTimer = window.setTimeout(() => {
		if (activeInlineNoticeEl === wrap) clearActiveInlineNotice();
	}, hideAfterMs);
}
function showToast(input) {
	const text = input.text.trim();
	if (!text) return;
	const now = Date.now();
	if (text === lastToastText && now - lastToastAt < 800) return;
	lastToastText = text;
	lastToastAt = now;
	if (input.kind === "success") lastSuccessToastAt = now;
	const title = input.title || defaultTitle(input.kind);
	const durationMs = input.durationMs ?? (input.kind === "error" ? 6500 : input.kind === "warning" ? 5800 : 4800);
	const id = `sv-notif-${++toastSeq}-${now}`;
	const item = {
		id,
		kind: input.kind,
		title,
		text,
		durationMs,
		createdAt: now
	};
	if (typeof window !== "undefined") try {
		window.sessionStorage.removeItem(CLIENT_NOTIF_STORAGE_KEY);
	} catch {}
	if (clientNotifications.length > 0) {
		clientNotifications = [];
		emitNotifications();
	}
	if (!input.skipInline) renderInlineNoticeUnderButton(item);
	toastList = [item];
	emitToasts();
	if (typeof window !== "undefined") window.setTimeout(() => {
		dismissToast(id);
	}, durationMs);
}
function hadRecentSuccessToast(windowMs = 600) {
	return Date.now() - lastSuccessToastAt < windowMs;
}
function beginButtonActivity(options) {
	const btn = pickFocusedButton(1200);
	const startedAt = Date.now();
	if (btn) {
		if (options.isMutation) clearActiveInlineNotice();
		const prevCount = activeCounts.get(btn) ?? 0;
		activeCounts.set(btn, prevCount + 1);
		if (prevCount === 0) {
			const hasInlineSpinner = Boolean(btn.querySelector(".animate-spin"));
			btn.setAttribute("aria-busy", "true");
			btn.dataset.svPrevDisabled = btn.disabled ? "1" : "0";
			if (hasInlineSpinner) btn.classList.add("sv-btn-loading-soft");
			else btn.classList.add("sv-btn-loading");
			if (options.isMutation && !btn.disabled) btn.disabled = true;
		}
	}
	return (ok) => {
		if (btn) {
			const nextCount = Math.max(0, (activeCounts.get(btn) ?? 1) - 1);
			activeCounts.set(btn, nextCount);
			if (nextCount === 0) {
				btn.classList.remove("sv-btn-loading", "sv-btn-loading-soft");
				btn.removeAttribute("aria-busy");
				if (options.isMutation && btn.dataset.svPrevDisabled === "0") btn.disabled = false;
				delete btn.dataset.svPrevDisabled;
			}
		}
		if (ok && options.fallbackSuccessText && Date.now() - startedAt >= 0) window.setTimeout(() => {
			if (!hadRecentSuccessToast(750)) showToast({
				kind: "success",
				text: options.fallbackSuccessText
			});
		}, 160);
	};
}
// src/lib/api.ts
var memoryToken = null;
function setAuthToken(token) {
	memoryToken = token;
}
var API_BASE_URL = String("").trim().replace(/\/+$/, "");
function resolveApiUrl(path) {
	if (/^https?:\/\//i.test(path)) return path;
	if (!API_BASE_URL) return path;
	return `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}
function getAuthToken() {
	return memoryToken;
}
var ApiError = class extends Error {
	constructor(message, status, data = {}) {
		super(message);
		this.status = status;
		this.data = data;
	}
};
async function apiRequest(path, options = {}) {
	const headers = new Headers(options.headers);
	headers.set("X-Requested-With", "SmartVarfy");
	if (memoryToken) headers.set("Authorization", `Bearer ${memoryToken}`);
	if (typeof options.body === "string" && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
	const method = (options.method || "GET").toUpperCase();
	const isMutation = method !== "GET" && method !== "HEAD";
	const isLogout = path.includes("/auth/logout");
	const finishActivity = beginButtonActivity({
		isMutation,
		fallbackSuccessText: isMutation && !isLogout ? "Action completed successfully." : void 0
	});
	try {
		const res = await fetch(resolveApiUrl(path), {
			...options,
			headers,
			credentials: "include"
		});
		const data = (res.headers.get("content-type") || "").includes("application/json") ? await res.json() : {};
		if (!res.ok) {
			finishActivity(false);
			throw new ApiError(data.error || `Request failed (${res.status})`, res.status, data);
		}
		finishActivity(true);
		return data;
	} catch (err) {
		finishActivity(false);
		throw err;
	}
}
async function downloadAuthenticatedFile(path, fallbackFilename) {
	const headers = new Headers();
	headers.set("X-Requested-With", "SmartVarfy");
	if (memoryToken) headers.set("Authorization", `Bearer ${memoryToken}`);
	const finishActivity = beginButtonActivity({ isMutation: false });
	try {
		const res = await fetch(resolveApiUrl(path), {
			method: "GET",
			headers,
			credentials: "include"
		});
		if (!res.ok) {
			let errorMsg = `Download failed (${res.status})`;
			if ((res.headers.get("content-type") || "").includes("application/json")) {
				const json = await res.json().catch(() => ({}));
				if (json.error) errorMsg = json.error;
			}
			throw new ApiError(errorMsg, res.status);
		}
		const filename = (res.headers.get("content-disposition") || "").match(/filename="?([^";\n]+)"?/i)?.[1]?.trim() || fallbackFilename;
		const source = res.headers.get("x-slip-source") || void 0;
		const blob = await res.blob();
		const blobUrl = URL.createObjectURL(blob);
		const link = document.createElement("a");
		link.href = blobUrl;
		link.download = filename;
		link.rel = "noopener";
		document.body.appendChild(link);
		link.click();
		link.remove();
		setTimeout(() => URL.revokeObjectURL(blobUrl), 4e3);
		finishActivity(true);
		showToast({
			kind: "success",
			text: `Downloaded ${filename}.`
		});
		return {
			ok: true,
			filename,
			source
		};
	} catch (err) {
		finishActivity(false);
		throw err;
	}
}
function formatNaira(kobo) {
	const naira = (Number(kobo) || 0) / 100;
	return new Intl.NumberFormat("en-NG", {
		style: "currency",
		currency: "NGN",
		minimumFractionDigits: 2,
		maximumFractionDigits: 2
	}).format(naira);
}
function formatDateTime(iso) {
	if (!iso) return "—";
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return "—";
	return d.toLocaleString("en-NG", {
		year: "numeric",
		month: "short",
		day: "numeric",
		hour: "2-digit",
		minute: "2-digit"
	});
}
function generateIdempotencyKey(prefix = "ver") {
	if (typeof crypto !== "undefined" && crypto.randomUUID) return `${prefix}-${crypto.randomUUID()}`;
	return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
// src/components/BrandMark.tsx
var BrandMark = ({ tone = "light", className = "" }) => {
	const textColor = tone === "dark" ? "text-white" : "text-[#083D1F]";
	return /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
		className: `inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`,
		children: [/* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
			className: "w-7 h-7 shrink-0",
			viewBox: "0 0 40 40",
			fill: "none",
			"aria-hidden": "true",
			children: [
				/* @__PURE__ */ import_jsx_runtime.jsx("rect", {
					width: "40",
					height: "40",
					rx: "9",
					fill: tone === "dark" ? "#0D5C2F" : "#083D1F"
				}),
				/* @__PURE__ */ import_jsx_runtime.jsx("path", {
					d: "M20 7.5L30.5 11.7V20C30.5 26.8 26 32.1 20 33.8C14 32.1 9.5 26.8 9.5 20V11.7L20 7.5Z",
					stroke: "#6EE7B7",
					strokeWidth: "2.2",
					strokeLinejoin: "round"
				}),
				/* @__PURE__ */ import_jsx_runtime.jsx("path", {
					d: "M15.8 20.2L18.7 23.1L24.5 17",
					stroke: "#6EE7B7",
					strokeWidth: "2.4",
					strokeLinecap: "round",
					strokeLinejoin: "round"
				})
			]
		}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
			className: `font-display text-lg font-bold tracking-tight ${textColor}`,
			children: "SmartVarfy"
		})]
	});
};
// src/components/AndroidDownloadButton.tsx
var DEFAULT_APK_PATH = "/downloads/smartvarfy.apk";
var AndroidDownloadButton = ({ variant = "dark", className = "" }) => {
	const [checking, setChecking] = import_react.useState(false);
	const [notice, setNotice] = import_react.useState(null);
	const apkUrl = String("").trim() || DEFAULT_APK_PATH;
	const isExternal = /^https?:\/\//i.test(apkUrl);
	const handleDownload = async () => {
		setNotice(null);
		if (isExternal) {
			window.location.href = apkUrl;
			return;
		}
		setChecking(true);
		try {
			const res = await fetch(apkUrl, {
				method: "HEAD",
				cache: "no-store"
			});
			const contentType = (res.headers.get("content-type") || "").toLowerCase();
			if (!res.ok || contentType.includes("text/html")) {
				setNotice("Android APK is being prepared. Run the \"Build Android APK\" workflow on GitHub to publish it here.");
				return;
			}
			const link = document.createElement("a");
			link.href = apkUrl;
			link.download = "SmartVarfy.apk";
			link.rel = "noopener";
			document.body.appendChild(link);
			link.click();
			link.remove();
		} catch {
			setNotice("Unable to reach the Android APK download right now. Please try again shortly.");
		} finally {
			setChecking(false);
		}
	};
	const styles = variant === "dark" ? "bg-white text-[#083D1F] hover:bg-emerald-50 border border-white/20" : "bg-[#0D5C2F] text-white hover:bg-[#083D1F] border border-[#0D5C2F]";
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: `inline-flex flex-col items-start gap-1.5 ${className}`,
		children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
			type: "button",
			onClick: () => void handleDownload(),
			disabled: checking,
			className: `inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap disabled:opacity-70 ${styles}`,
			children: [checking ? /* @__PURE__ */ import_jsx_runtime.jsx(LoaderCircle, { className: "w-4 h-4 animate-spin shrink-0" }) : /* @__PURE__ */ import_jsx_runtime.jsx(Download, { className: "w-4 h-4 shrink-0" }), checking ? "Checking APK…" : "Download Android App (.APK)"]
		}), notice && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
			role: "status",
			className: `text-xs max-w-xs leading-relaxed ${variant === "dark" ? "text-amber-200" : "text-amber-800"}`,
			children: notice
		})]
	});
};
// src/pages/LandingPage.tsx
var FAQS = [
	{
		q: "Are full NIN or BVN numbers stored in your database?",
		a: "No. Every identifier is masked immediately (for example *******4821) and replaced with a keyed cryptographic hash for duplicate checks. Application and API logs automatically redact 11-digit numbers and credentials."
	},
	{
		q: "How does wallet funding work?",
		a: "Customers fund their NGN wallet directly through Paystack. Wallet credit is applied only after Paystack transaction verification or a signed server-side webhook confirms the exact payment inside a locked database transaction."
	},
	{
		q: "What happens if a verification fails or times out?",
		a: "If the identity provider returns a confirmed failure, the verification charge is refunded automatically to your wallet with a unique reference. If a network timeout leaves the result unknown, the request pauses for status reconciliation so you are never double-charged."
	},
	{
		q: "Can I use the same account on Android and desktop?",
		a: "Yes. The web platform is an installable Progressive Web App (PWA) and shares the exact same Express/PostgreSQL backend, authentication, wallet balance, and receipt history with the Capacitor Android application."
	},
	{
		q: "Is my identity provider API key exposed to browsers or the APK?",
		a: "Never. All verification services route through a single backend integration module reading encrypted credentials from server environment variables or the protected admin configuration table."
	}
];
var HOW_STEPS = [
	{
		num: "01",
		title: "Create Account & Fund Wallet",
		desc: "Register your individual or business account, verify your contact details, and deposit NGN into your dedicated wallet."
	},
	{
		num: "02",
		title: "Select Service & Confirm Authorization",
		desc: "Pick an authorized NIN, BVN, or CAC service, enter the required details, and confirm authorization from the data owner with your 4-digit PIN."
	},
	{
		num: "03",
		title: "Server-Side Adapter Processing",
		desc: "Our backend validates input, reserves the fee atomically with an idempotency key, and calls the centralized identity API."
	},
	{
		num: "04",
		title: "Authorized Result & Receipt",
		desc: "Inspect the masked confirmation status immediately and print or export a structured receipt for compliance records."
	}
];
var LandingPage = ({ services, isMockMode, onNavigateAuth, canClaimInitialAdmin, isAuthenticated, isAdmin, onOpenDashboard }) => {
	const [openFaq, setOpenFaq] = import_react.useState(0);
	const [mobileMenuOpen, setMobileMenuOpen] = import_react.useState(false);
	const ninServices = services.filter((s) => s.category === "NIN");
	const bvnServices = services.filter((s) => s.category === "BVN");
	const businessAndModServices = services.filter((s) => s.category === "CAC" || s.category === "MODIFICATION" || s.category === "OTHER");
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "min-h-screen bg-[#FFFFFF] text-[#083D1F]",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs("header", {
				className: "sticky top-0 z-40 bg-[#083D1F]/95 backdrop-blur border-b border-white/10",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsx("a", {
							href: "#top",
							className: "shrink-0",
							children: /* @__PURE__ */ import_jsx_runtime.jsx(BrandMark, { tone: "dark" })
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("nav", {
							className: "hidden md:flex items-center gap-7 text-sm font-medium text-slate-300",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("a", {
									href: "#services",
									className: "hover:text-white transition-colors whitespace-nowrap shrink-0",
									children: "Services"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("a", {
									href: "#how-it-works",
									className: "hover:text-white transition-colors whitespace-nowrap shrink-0",
									children: "How It Works"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("a", {
									href: "#pricing",
									className: "hover:text-white transition-colors whitespace-nowrap shrink-0",
									children: "Pricing"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("a", {
									href: "#security",
									className: "hover:text-white transition-colors whitespace-nowrap shrink-0",
									children: "Security"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("a", {
									href: "#faq",
									className: "hover:text-white transition-colors whitespace-nowrap shrink-0",
									children: "FAQ"
								})
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "hidden md:flex items-center gap-4 shrink-0",
							children: isAuthenticated ? /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: onOpenDashboard,
								className: "px-4 py-2 text-sm font-semibold rounded-lg bg-[#059669] hover:bg-[#047857] text-white transition-colors whitespace-nowrap shrink-0",
								children: isAdmin ? "Open Admin Console" : "Open Dashboard"
							}) : /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => onNavigateAuth("register"),
								className: "px-4 py-2 text-sm font-semibold rounded-lg bg-[#059669] hover:bg-[#047857] text-white transition-colors whitespace-nowrap shrink-0",
								children: "Create Account"
							})
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							onClick: () => setMobileMenuOpen((v) => !v),
							"aria-label": "Toggle navigation menu",
							className: "md:hidden p-2 text-slate-200 hover:text-white",
							children: mobileMenuOpen ? /* @__PURE__ */ import_jsx_runtime.jsx(X, { className: "w-5 h-5" }) : /* @__PURE__ */ import_jsx_runtime.jsx(Menu, { className: "w-5 h-5" })
						})
					]
				}), mobileMenuOpen && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "md:hidden bg-[#083D1F] border-t border-white/10 px-4 py-4 space-y-3",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsx("a", {
							href: "#services",
							onClick: () => setMobileMenuOpen(false),
							className: "block py-1.5 text-sm text-slate-200",
							children: "Services"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("a", {
							href: "#how-it-works",
							onClick: () => setMobileMenuOpen(false),
							className: "block py-1.5 text-sm text-slate-200",
							children: "How It Works"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("a", {
							href: "#pricing",
							onClick: () => setMobileMenuOpen(false),
							className: "block py-1.5 text-sm text-slate-200",
							children: "Pricing"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("a", {
							href: "#security",
							onClick: () => setMobileMenuOpen(false),
							className: "block py-1.5 text-sm text-slate-200",
							children: "Security"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("a", {
							href: "#faq",
							onClick: () => setMobileMenuOpen(false),
							className: "block py-1.5 text-sm text-slate-200",
							children: "FAQ"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "pt-3 border-t border-white/10 flex flex-col gap-2.5",
							children: isAuthenticated ? /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => {
									setMobileMenuOpen(false);
									onOpenDashboard();
								},
								className: "w-full py-2.5 text-sm font-semibold rounded-lg bg-[#059669] text-white",
								children: "Open Dashboard"
							}) : /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => {
									setMobileMenuOpen(false);
									onNavigateAuth("register");
								},
								className: "w-full py-2.5 text-sm font-semibold rounded-lg bg-[#059669] text-white",
								children: "Create Account"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => {
									setMobileMenuOpen(false);
									onNavigateAuth("login");
								},
								className: "w-full py-2.5 text-sm font-medium rounded-lg border border-white/20 text-white",
								children: "Sign In"
							})] })
						})
					]
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				id: "top",
				className: "relative bg-[#083D1F] text-white overflow-hidden",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsx("img", {
						src: "/src/assets/images/hero_lagos_fintech_1797865255272.jpg",
						alt: "Modern financial district towers in Lagos at twilight",
						referrerPolicy: "no-referrer",
						className: "absolute inset-0 w-full h-full object-cover object-center opacity-30"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("div", { className: "absolute inset-0 bg-gradient-to-r from-[#062D17] via-[#083D1F]/90 to-[#0D5C2F]/60" }),
					/* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 sm:py-28 lg:py-32",
						children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "max-w-2xl",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-xs font-medium tracking-wide text-emerald-400",
									children: "Nigerian Identity Verification · NIN & BVN Infrastructure"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("h1", {
									className: "mt-4 font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-bold leading-[1.08] tracking-tight text-balance",
									children: "Verify NIN and BVN identities with bank-grade control"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "mt-5 text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl",
									children: "A unified web, PWA, and Android verification platform built for Nigerian businesses and compliance teams. Fund your NGN wallet, run consent-backed identity checks, and issue masked receipts from one protected backend."
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "mt-8 flex flex-wrap items-center gap-4",
									children: [
										isAuthenticated ? /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											onClick: onOpenDashboard,
											className: "inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-lg bg-[#059669] hover:bg-[#047857] text-white transition-colors",
											children: [isAdmin ? "Open Admin Console" : "Go to Customer Dashboard", /* @__PURE__ */ import_jsx_runtime.jsx(ArrowRight, { className: "w-4 h-4" })]
										}) : /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											onClick: () => onNavigateAuth("register"),
											className: "inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-lg bg-[#059669] hover:bg-[#047857] text-white transition-colors",
											children: ["Create Account", /* @__PURE__ */ import_jsx_runtime.jsx(ArrowRight, { className: "w-4 h-4" })]
										}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => onNavigateAuth("login"),
											className: "inline-flex items-center gap-2 px-5 py-3 text-sm font-medium rounded-lg border border-white/25 text-white hover:bg-white/10 transition-colors",
											children: "Sign In"
										})] }),
										/* @__PURE__ */ import_jsx_runtime.jsx(AndroidDownloadButton, { variant: "dark" }),
										/* @__PURE__ */ import_jsx_runtime.jsx(PWAInstallButton, { variant: "dark" })
									]
								}),
								isMockMode && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "mt-6 text-xs text-amber-300/95",
									children: "Current integration state: Mock testing mode active until provider API documentation and credentials are connected in the Admin Console."
								})
							]
						})
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "relative border-t border-white/10 bg-[#062D17]/80",
						children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-5 grid grid-cols-2 lg:grid-cols-4 gap-6 text-sm",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "font-mono text-base font-semibold text-white",
									children: "ID & Virtual Purchases"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "mt-0.5 text-xs text-slate-400",
									children: "NIN, BVN, Data, Airtime & Bills"
								})] }),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "font-mono text-base font-semibold text-white",
									children: "NDPC-Aligned"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "mt-0.5 text-xs text-slate-400",
									children: "Masked IDs & encrypted results"
								})] }),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "font-mono text-base font-semibold text-white",
									children: "Atomic NGN Wallet"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "mt-0.5 text-xs text-slate-400",
									children: "Webhook-verified deposits"
								})] }),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "font-mono text-base font-semibold text-white",
									children: "Developer API v1"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "mt-0.5 text-xs text-slate-400",
									children: "Web, PWA, Android & REST"
								})] })
							]
						})
					})
				]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				id: "services",
				className: "mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 lg:py-24",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "max-w-2xl",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-xs font-medium text-emerald-700",
							children: "Verification Capabilities"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
							className: "mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0B172A] text-balance",
							children: "Built around your identity verification API"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "mt-3 text-slate-600 leading-relaxed",
							children: "Every enabled service below is dynamically loaded from PostgreSQL and routed through a single server-side integration module. Administrators can adjust pricing or enable additional provider capabilities without redeploying the frontend."
						})
					]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "mt-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "lg:col-span-5 rounded-xl overflow-hidden bg-[#0B172A] flex flex-col",
						children: /* @__PURE__ */ import_jsx_runtime.jsx("img", {
							src: "/src/assets/images/nin_compliance_desk_1797865257450.jpg",
							alt: "Nigerian financial compliance officer verifying customer records",
							referrerPolicy: "no-referrer",
							className: "w-full h-64 lg:h-full object-cover object-top"
						})
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "lg:col-span-7 divide-y divide-slate-200 border border-slate-200 rounded-xl bg-white",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "p-6 sm:p-8",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs font-medium text-slate-500",
										children: "01. National Identification Number"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
										className: "mt-1 font-display text-xl font-bold text-[#0B172A]",
										children: "NIN Verification Services"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "mt-2 text-sm text-slate-600",
										children: "Confirm 11-digit National Identification Numbers and cross-check submitted names and dates of birth against authorized provider responses."
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("ul", {
										className: "mt-4 space-y-2 text-sm text-slate-700",
										children: ninServices.map((s) => /* @__PURE__ */ import_jsx_runtime.jsxs("li", {
											className: "flex items-center justify-between gap-4 py-1.5 border-b border-slate-100 last:border-b-0",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "font-medium text-slate-900",
												children: s.name
											}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "font-mono text-xs font-semibold text-emerald-700 tabular-nums whitespace-nowrap",
												children: formatNaira(s.priceKobo)
											})]
										}, s.code))
									})
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "p-6 sm:p-8",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs font-medium text-slate-500",
										children: "02. Bank Verification Number"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
										className: "mt-1 font-display text-xl font-bold text-[#0B172A]",
										children: "BVN Verification Services"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "mt-2 text-sm text-slate-600",
										children: "Validate 11-digit Bank Verification Numbers for fintech onboarding, lending checks, and fraud prevention with full consent logging."
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("ul", {
										className: "mt-4 space-y-2 text-sm text-slate-700",
										children: bvnServices.map((s) => /* @__PURE__ */ import_jsx_runtime.jsxs("li", {
											className: "flex items-center justify-between gap-4 py-1.5 border-b border-slate-100 last:border-b-0",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "font-medium text-slate-900",
												children: s.name
											}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "font-mono text-xs font-semibold text-emerald-700 tabular-nums whitespace-nowrap",
												children: formatNaira(s.priceKobo)
											})]
										}, s.code))
									})
								]
							}),
							businessAndModServices.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "p-6 sm:p-8",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs font-medium text-slate-500",
										children: "03. Business KYC, Modifications & Developer API"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
										className: "mt-1 font-display text-xl font-bold text-[#0B172A]",
										children: "CAC, Modification & Extensible Services"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "mt-2 text-sm text-slate-600",
										children: [
											"Run Corporate Affairs Commission lookups, submit authorized record modification requests, or integrate programmatically through your customer ",
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "font-mono text-xs",
												children: "/api/v1"
											}),
											" keys."
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("ul", {
										className: "mt-4 space-y-2 text-sm text-slate-700",
										children: businessAndModServices.map((s) => /* @__PURE__ */ import_jsx_runtime.jsxs("li", {
											className: "flex items-center justify-between gap-4 py-1.5 border-b border-slate-100 last:border-b-0",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "font-medium text-slate-900",
												children: s.name
											}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "font-mono text-xs font-semibold text-emerald-700 tabular-nums whitespace-nowrap",
												children: formatNaira(s.priceKobo)
											})]
										}, s.code))
									})
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "p-6 sm:p-8",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs font-medium text-slate-500",
										children: "04. Data, Airtime & Bill Payments"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
										className: "mt-1 font-display text-xl font-bold text-[#0B172A]",
										children: "Virtual Purchases"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "mt-2 text-sm text-slate-600",
										children: "Purchase everyday digital utilities directly from your SmartVarfy wallet with 4-digit PIN protection and automatic refunds on failed orders."
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("ul", {
										className: "mt-4 space-y-2 text-sm text-slate-700",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("li", {
												className: "flex items-center justify-between gap-4 py-1.5 border-b border-slate-100",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "font-medium text-slate-900",
													children: "Data Bundles"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "text-xs font-semibold text-emerald-700",
													children: "MTN · Airtel · Glo · 9mobile"
												})]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("li", {
												className: "flex items-center justify-between gap-4 py-1.5 border-b border-slate-100",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "font-medium text-slate-900",
													children: "Airtime Top-up (VTU)"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "text-xs font-semibold text-emerald-700",
													children: "From ₦50"
												})]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("li", {
												className: "flex items-center justify-between gap-4 py-1.5 border-b border-slate-100",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "font-medium text-slate-900",
													children: "Cable TV Subscriptions"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "text-xs font-semibold text-emerald-700",
													children: "GOtv · DStv · Startimes"
												})]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("li", {
												className: "flex items-center justify-between gap-4 py-1.5 border-b border-slate-100",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "font-medium text-slate-900",
													children: "Electricity Bill Payments"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "text-xs font-semibold text-emerald-700",
													children: "Prepaid & Postpaid"
												})]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("li", {
												className: "flex items-center justify-between gap-4 py-1.5",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "font-medium text-slate-900",
													children: "Exam Result Checker PINs"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "text-xs font-semibold text-emerald-700",
													children: "WAEC · NECO · NABTEB"
												})]
											})
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => isAuthenticated ? onOpenDashboard() : onNavigateAuth("register"),
										className: "mt-5 inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 hover:text-emerald-900",
										children: [isAuthenticated ? "Open Virtual Purchases" : "Create Account for Virtual Purchases", /* @__PURE__ */ import_jsx_runtime.jsx(ArrowRight, { className: "w-4 h-4" })]
									})
								]
							})
						]
					})]
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("section", {
				id: "how-it-works",
				className: "bg-[#F6F8FA] border-y border-slate-200 py-20 lg:py-24",
				children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "mx-auto max-w-7xl px-4 sm:px-6 lg:px-8",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "max-w-2xl",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-xs font-medium text-emerald-700",
							children: "Verification Workflow"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("h2", {
							className: "mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0B172A]",
							children: "Four auditable steps from consent to receipt"
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8",
						children: HOW_STEPS.map((step) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "pt-5 border-t-2 border-[#0B172A]",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "font-mono text-xs font-semibold text-emerald-700 tabular-nums",
									children: step.num
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
									className: "mt-2 font-display text-lg font-bold text-[#0B172A]",
									children: step.title
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "mt-2 text-sm text-slate-600 leading-relaxed",
									children: step.desc
								})
							]
						}, step.num))
					})]
				})
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				id: "security",
				className: "mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 lg:py-24 space-y-20",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "grid grid-cols-1 lg:grid-cols-12 gap-10 items-center",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "lg:col-span-6 space-y-6",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-xs font-medium text-emerald-700",
							children: "Security & NDPC Protection"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("h2", {
							className: "mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0B172A] text-balance",
							children: "Engineered for sensitive Nigerian identity records"
						})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-4",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-start gap-3.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Lock, { className: "w-5 h-5 text-emerald-700 shrink-0 mt-0.5" }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
										className: "font-display text-sm font-semibold text-[#0B172A]",
										children: "Backend-Only API Credentials"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-sm text-slate-600 mt-0.5",
										children: "Provider secrets are encrypted with AES-256-GCM at rest and never exposed in browser bundles, cookies, or the Android APK."
									})] })]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-start gap-3.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldCheck, { className: "w-5 h-5 text-emerald-700 shrink-0 mt-0.5" }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
										className: "font-display text-sm font-semibold text-[#0B172A]",
										children: "Purpose Limitation & Redaction"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-sm text-slate-600 mt-0.5",
										children: "Every request requires explicit customer consent and purpose declaration. Raw 11-digit numbers are masked and scrubbed from logs."
									})] })]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-start gap-3.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Wallet, { className: "w-5 h-5 text-emerald-700 shrink-0 mt-0.5" }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
										className: "font-display text-sm font-semibold text-[#0B172A]",
										children: "Idempotent Wallet Accounting"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-sm text-slate-600 mt-0.5",
										children: "PostgreSQL row-level locks and unique transaction references prevent duplicate deductions, double credits, and unverified balances."
									})] })]
								})
							]
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "lg:col-span-6",
						children: /* @__PURE__ */ import_jsx_runtime.jsx("img", {
							src: "/src/assets/images/security_architecture_1797865258798.jpg",
							alt: "Precision dark navy metal and emerald glass architectural fins symbolizing data protection",
							referrerPolicy: "no-referrer",
							className: "w-full h-72 sm:h-96 object-cover rounded-xl"
						})
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "grid grid-cols-1 lg:grid-cols-12 gap-10 items-center",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "lg:col-span-6 order-2 lg:order-1",
						children: /* @__PURE__ */ import_jsx_runtime.jsx("img", {
							src: "/src/assets/images/mobile_pwa_banking_1797865256820.jpg",
							alt: "Smartphone ready for mobile identity verification and wallet management",
							referrerPolicy: "no-referrer",
							className: "w-full h-72 sm:h-96 object-cover rounded-xl"
						})
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "lg:col-span-6 order-1 lg:order-2 space-y-4",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xs font-medium text-emerald-700",
								children: "Android & Progressive Web App"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
								className: "font-display text-3xl font-bold tracking-tight text-[#0B172A]",
								children: "One platform across phones, tablets, and desktops"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-slate-600 leading-relaxed",
								children: "Install SmartVarfy directly from your browser on Android or iOS, or package the same build using the included Capacitor configuration for the Google Play Store. Both clients share the same database, authentication tokens, wallet ledger, and verification services."
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "pt-2 flex flex-wrap items-center gap-3",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx(AndroidDownloadButton, { variant: "light" }),
									/* @__PURE__ */ import_jsx_runtime.jsx(PWAInstallButton, { variant: "light" }),
									/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "inline-flex items-center gap-1.5 text-xs text-slate-600",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Smartphone, { className: "w-4 h-4 text-emerald-700" }), "Live-synced with www.smartvarfy.com.ng"]
									})
								]
							})
						]
					})]
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("section", {
				id: "pricing",
				className: "bg-[#083D1F] text-white py-20 lg:py-24",
				children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "mx-auto max-w-7xl px-4 sm:px-6 lg:px-8",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-col md:flex-row md:items-end justify-between gap-6",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "max-w-xl",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xs font-medium text-emerald-400",
								children: "Transparent Pay-As-You-Verify Pricing"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("h2", {
								className: "mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight",
								children: "Live rates synced from the Admin Console"
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: () => onNavigateAuth("register"),
							className: "inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#059669] hover:bg-[#047857] text-white transition-colors self-start whitespace-nowrap",
							children: ["Start Verifying", /* @__PURE__ */ import_jsx_runtime.jsx(ArrowRight, { className: "w-4 h-4" })]
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "mt-10 overflow-x-auto border border-white/15 rounded-xl",
						children: /* @__PURE__ */ import_jsx_runtime.jsxs("table", {
							className: "w-full text-left border-collapse",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("thead", { children: /* @__PURE__ */ import_jsx_runtime.jsxs("tr", {
								className: "border-b border-white/15 text-xs font-medium text-slate-400 bg-white/5",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("th", {
										className: "py-3.5 px-5",
										children: "Service Name"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("th", {
										className: "py-3.5 px-5",
										children: "Category"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("th", {
										className: "py-3.5 px-5 hidden sm:table-cell",
										children: "Authorized Summary"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("th", {
										className: "py-3.5 px-5 text-right",
										children: "Price per Check"
									})
								]
							}) }), /* @__PURE__ */ import_jsx_runtime.jsx("tbody", {
								className: "divide-y divide-white/10 text-sm",
								children: services.map((svc) => /* @__PURE__ */ import_jsx_runtime.jsxs("tr", {
									className: "hover:bg-white/5 transition-colors",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("td", {
											className: "py-4 px-5 font-medium text-white",
											children: svc.name
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("td", {
											className: "py-4 px-5 text-slate-300",
											children: svc.category
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("td", {
											className: "py-4 px-5 text-slate-400 hidden sm:table-cell",
											children: /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
												className: "inline-flex items-center gap-1.5",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx(FileCheck2, { className: "w-3.5 h-3.5 text-emerald-400 shrink-0" }), "Printable & JSON receipt included"]
											})
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("td", {
											className: "py-4 px-5 text-right font-mono font-semibold text-emerald-400 tabular-nums whitespace-nowrap",
											children: formatNaira(svc.priceKobo)
										})
									]
								}, svc.code))
							})]
						})
					})]
				})
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				id: "faq",
				className: "mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-20 lg:py-24",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "text-center",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "text-xs font-medium text-emerald-700",
						children: "Frequently Asked Questions"
					}), /* @__PURE__ */ import_jsx_runtime.jsx("h2", {
						className: "mt-2 font-display text-3xl font-bold tracking-tight text-[#0B172A]",
						children: "Security, wallet billing, and integration details"
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "mt-10 divide-y divide-slate-200 border-y border-slate-200",
					children: FAQS.map((item, idx) => {
						const isOpen = openFaq === idx;
						return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "py-4",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: () => setOpenFaq(isOpen ? null : idx),
								className: "w-full flex items-center justify-between gap-4 text-left py-1 font-display text-base font-semibold text-[#0B172A]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: item.q }), /* @__PURE__ */ import_jsx_runtime.jsx(ChevronDown, { className: `w-4 h-4 text-slate-500 shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}` })]
							}), isOpen && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "mt-2.5 text-sm text-slate-600 leading-relaxed pr-8",
								children: item.a
							})]
						}, item.q);
					})
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("section", {
				className: "bg-[#F6F8FA] border-t border-slate-200 py-16",
				children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-8",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
						className: "font-display text-2xl font-bold text-[#0B172A]",
						children: "Need compliance or API onboarding help?"
					}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "mt-1.5 text-sm text-slate-600",
						children: "Reach our Nigerian support desk for provider onboarding, enterprise limits, or NDPC documentation requests."
					})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-center gap-6 text-sm text-slate-700",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
							className: "inline-flex items-center gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Mail, { className: "w-4 h-4 text-emerald-700" }), "support@smartvarfy.com.ng"]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("a", {
							href: "https://wa.me/2348137663316",
							target: "_blank",
							rel: "noopener noreferrer",
							className: "inline-flex items-center gap-2 hover:text-[#0D5C2F]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Phone, { className: "w-4 h-4 text-emerald-700" }), "+234 813 766 3316 (WhatsApp)"]
						})]
					})]
				})
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("footer", {
				className: "bg-[#062D17] text-emerald-100/75 py-10 border-t border-white/10",
				children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "space-y-1.5",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(BrandMark, { tone: "dark" }), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
							className: "text-xs text-slate-500",
							children: [
								"© ",
								(/* @__PURE__ */ new Date()).getFullYear(),
								" SmartVarfy. Consent-based identity verification infrastructure."
							]
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-center gap-6 text-xs",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => onNavigateAuth("login"),
								className: "hover:text-white transition-colors",
								children: "Customer Sign In"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => onNavigateAuth("register"),
								className: "hover:text-white transition-colors",
								children: "Register"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => onNavigateAuth(canClaimInitialAdmin ? "claim-admin" : "login"),
								className: "hover:text-white transition-colors",
								children: canClaimInitialAdmin ? "Initial Admin Setup" : "Admin Portal"
							})
						]
					})]
				})
			})
		]
	});
};
// src/App.tsx
var AuthPage = import_react.lazy(() => __vitePreload(() => import("./AuthPage-BNvku9Kk.js").then((m) => ({ default: m.AuthPage })), __vite__mapDeps([0,1,2,3,4])));
var CustomerPortal = import_react.lazy(() => __vitePreload(() => import("./CustomerPortal-Dj2vrCaJ.js").then((m) => ({ default: m.CustomerPortal })), __vite__mapDeps([5,1,2,3,4,6])));
var AdminConsole = import_react.lazy(() => __vitePreload(() => import("./AdminConsole-CUXeUlRP.js").then((m) => ({ default: m.AdminConsole })), __vite__mapDeps([7,1,2,3,6,4])));
var RouteFallback = () => /* @__PURE__ */ import_jsx_runtime.jsx("div", {
	className: "min-h-screen bg-[#083D1F] flex items-center justify-center text-white",
	children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "text-center space-y-3",
		children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", { className: "w-8 h-8 rounded-full border-2 border-emerald-300 border-t-transparent animate-spin mx-auto" }), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
			className: "text-xs text-emerald-100 font-medium",
			children: "Loading SmartVarfy…"
		})]
	})
});
function App() {
	const [view, setView] = import_react.useState("landing");
	const [authMode, setAuthMode] = import_react.useState("login");
	const [booting, setBooting] = import_react.useState(true);
	const [user, setUser] = import_react.useState(null);
	const [services, setServices] = import_react.useState([]);
	const [isMockMode, setIsMockMode] = import_react.useState(true);
	const [canClaimInitialAdmin, setCanClaimInitialAdmin] = import_react.useState(false);
	const [requiresSetupPasscode, setRequiresSetupPasscode] = import_react.useState(false);
	const childBackHandlerRef = import_react.useRef(null);
	const viewRef = import_react.useRef("landing");
	viewRef.current = view;
	const registerBackHandler = import_react.useCallback((fn) => {
		childBackHandlerRef.current = fn;
	}, []);
	import_react.useEffect(() => installButtonActivityListeners(), []);
	const navigateView = import_react.useCallback((nextView, push = true) => {
		setView(nextView);
		if (push && typeof window !== "undefined") try {
			window.history.pushState({ ntView: nextView }, "", `#${nextView}`);
		} catch {}
	}, []);
	const handleGlobalBack = import_react.useCallback(() => {
		if (childBackHandlerRef.current && childBackHandlerRef.current()) return true;
		if (viewRef.current === "auth") {
			navigateView("landing", true);
			return true;
		}
		if (viewRef.current === "admin" && user) {
			navigateView("customer", true);
			return true;
		}
		return false;
	}, [navigateView, user]);
	import_react.useEffect(() => {
		if (typeof window === "undefined") return;
		try {
			window.history.replaceState({ ntView: "landing" }, "", window.location.hash || "#landing");
		} catch {}
		const onPopState = (ev) => {
			if (childBackHandlerRef.current && childBackHandlerRef.current()) {
				try {
					window.history.pushState({ ntView: viewRef.current }, "", `#${viewRef.current}`);
				} catch {}
				return;
			}
			const next = ev.state?.ntView;
			if (next === "landing" || next === "auth" || next === "customer" || next === "admin") {
				if ((next === "customer" || next === "admin") && !user) setView("landing");
				else if (next === "admin" && !user?.admin) setView("customer");
				else setView(next);
			}
		};
		window.addEventListener("popstate", onPopState);
		return () => window.removeEventListener("popstate", onPopState);
	}, [user]);
	import_react.useEffect(() => {
		if (!Capacitor.isNativePlatform()) return;
		let listenerHandle = null;
		App$1.addListener("backButton", ({ canGoBack }) => {
			if (!handleGlobalBack()) {
				if (canGoBack) window.history.back();
				else App$1.exitApp().catch(() => {});
			}
		}).then((handle) => {
			listenerHandle = handle;
		}).catch(() => {});
		return () => {
			listenerHandle?.remove().catch(() => {});
		};
	}, [handleGlobalBack]);
	const loadPublicServices = import_react.useCallback(async () => {
		try {
			const data = await apiRequest("/api/services");
			setServices(data.services || []);
			setIsMockMode(Boolean(data.isMockMode));
		} catch {}
	}, []);
	const loadBootstrapStatus = import_react.useCallback(async () => {
		try {
			const data = await apiRequest("/api/auth/bootstrap-status");
			setCanClaimInitialAdmin(Boolean(data.canClaimInitialAdmin));
			setRequiresSetupPasscode(Boolean(data.requiresSetupPasscode));
		} catch {}
	}, []);
	const refreshSession = import_react.useCallback(async (navigateOnSuccess = false) => {
		try {
			const data = await apiRequest("/api/auth/me");
			setUser(data.user);
			if (navigateOnSuccess) navigateView(data.user.admin ? "admin" : "customer", true);
			return data.user;
		} catch {
			setUser(null);
			return null;
		}
	}, [navigateView]);
	import_react.useEffect(() => {
		let mounted = true;
		const params = new URLSearchParams(window.location.search);
		const payRef = params.get("payment_ref") || params.get("reference") || params.get("trxref") || "";
		const hasPaystackReturn = /^NT-PAY-/i.test(payRef);
		if (hasPaystackReturn) try {
			sessionStorage.setItem("smartvarfy_pending_paystack_ref", payRef);
		} catch {}
		(async () => {
			const [, , sessionUser] = await Promise.all([
				loadPublicServices(),
				loadBootstrapStatus(),
				refreshSession(false)
			]);
			if (mounted) {
				if (sessionUser) {
					const currentHash = window.location.hash;
					const targetView = hasPaystackReturn ? "customer" : sessionUser.admin ? currentHash === "#customer" ? "customer" : "admin" : "customer";
					setView(targetView);
					try {
						window.history.replaceState({ ntView: targetView }, "", `#${targetView}`);
					} catch {}
				}
				setBooting(false);
			}
		})();
		return () => {
			mounted = false;
		};
	}, [
		loadPublicServices,
		loadBootstrapStatus,
		refreshSession
	]);
	const handleNavigateAuth = (mode) => {
		setAuthMode(mode);
		navigateView("auth", true);
	};
	const handleAuthSuccess = async () => {
		await loadBootstrapStatus();
		if (!await refreshSession(true)) navigateView("landing", true);
	};
	const handleLogout = async () => {
		try {
			await apiRequest("/api/auth/logout", { method: "POST" });
		} catch {}
		setAuthToken(null);
		setUser(null);
		navigateView("landing", true);
	};
	if (booting) return /* @__PURE__ */ import_jsx_runtime.jsx("div", {
		className: "min-h-screen bg-[#083D1F] flex items-center justify-center text-white",
		children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			className: "text-center space-y-3",
			children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", { className: "w-8 h-8 rounded-full border-2 border-emerald-300 border-t-transparent animate-spin mx-auto" }), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
				className: "text-xs text-emerald-100 font-medium",
				children: "Loading SmartVarfy…"
			})]
		})
	});
	return /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [
		view === "landing" && /* @__PURE__ */ import_jsx_runtime.jsx(LandingPage, {
			services,
			isMockMode,
			canClaimInitialAdmin,
			isAuthenticated: Boolean(user),
			isAdmin: Boolean(user?.admin),
			onNavigateAuth: handleNavigateAuth,
			onOpenDashboard: () => navigateView(user?.admin ? "admin" : "customer", true)
		}),
		/* @__PURE__ */ import_jsx_runtime.jsxs(import_react.Suspense, {
			fallback: /* @__PURE__ */ import_jsx_runtime.jsx(RouteFallback, {}),
			children: [
				view === "auth" && /* @__PURE__ */ import_jsx_runtime.jsx(AuthPage, {
					initialMode: authMode,
					canClaimInitialAdmin,
					requiresSetupPasscode,
					onSuccess: handleAuthSuccess,
					onBackHome: () => navigateView("landing", true),
					registerBackHandler
				}),
				view === "customer" && user && /* @__PURE__ */ import_jsx_runtime.jsx(CustomerPortal, {
					user,
					services,
					isMockMode,
					onRefreshUser: async () => {
						await refreshSession(false);
					},
					onLogout: handleLogout,
					onSwitchToAdmin: user.admin ? () => navigateView("admin", true) : void 0,
					registerBackHandler
				}),
				view === "admin" && user?.admin && /* @__PURE__ */ import_jsx_runtime.jsx(AdminConsole, {
					user,
					onRefreshPublicServices: loadPublicServices,
					onSwitchToCustomer: () => navigateView("customer", true),
					onLogout: handleLogout,
					registerBackHandler
				})
			]
		}),
		/* @__PURE__ */ import_jsx_runtime.jsx(OfflineIndicator, {}),
		/* @__PURE__ */ import_jsx_runtime.jsx(WhatsAppButton, { liftForMobileNav: view === "customer" }),
		/* @__PURE__ */ import_jsx_runtime.jsx(ToastHost, {})
	] });
}
// src/main.tsx
if (typeof window !== "undefined" && "serviceWorker" in navigator) registerSW({ immediate: true });
import_client.createRoot(document.getElementById("root")).render(/* @__PURE__ */ import_jsx_runtime.jsx(App, {}));
export { formatNaira as a, setAuthToken as c, WebPlugin as d, __vitePreload as f, formatDateTime as i, showToast as l, apiRequest as n, generateIdempotencyKey as o, downloadAuthenticatedFile as r, getAuthToken as s, BrandMark as t, PWAInstallButton as u };
