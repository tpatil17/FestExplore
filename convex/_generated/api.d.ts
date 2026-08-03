/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as demo from "../demo.js";
import type * as demoSeed from "../demoSeed.js";
import type * as jambase from "../jambase.js";
import type * as jambaseCache from "../jambaseCache.js";
import type * as jambaseConstants from "../jambaseConstants.js";
import type * as jambaseImport from "../jambaseImport.js";
import type * as jambaseNormalize from "../jambaseNormalize.js";
import type * as jambaseValidators from "../jambaseValidators.js";
import type * as location from "../location.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  demo: typeof demo;
  demoSeed: typeof demoSeed;
  jambase: typeof jambase;
  jambaseCache: typeof jambaseCache;
  jambaseConstants: typeof jambaseConstants;
  jambaseImport: typeof jambaseImport;
  jambaseNormalize: typeof jambaseNormalize;
  jambaseValidators: typeof jambaseValidators;
  location: typeof location;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
