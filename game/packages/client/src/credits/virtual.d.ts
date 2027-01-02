/** @spec docs/BACKLOG.md#O1-79 | docs/DESIGN_SYSTEM_APP.md §14.131 */
declare module 'virtual:third-party' {
  export const thirdParty: readonly import('../../thirdParty').ShippedPackage[];
}
