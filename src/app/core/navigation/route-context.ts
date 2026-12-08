import { Injectable } from '@angular/core';
import { BaseRouteReuseStrategy } from '@angular/router';
import type { ActivatedRouteSnapshot, Route } from '@angular/router';
import { unsavedChangesGuard } from './unsaved-changes';

function sameContext(
  from: ActivatedRouteSnapshot,
  to: ActivatedRouteSnapshot,
  queryKeys: readonly string[],
): boolean {
  return (
    from.pathFromRoot.every((node, index) => {
      const next = to.pathFromRoot[index];
      return (
        node.url.length === next?.url.length &&
        node.url.every((segment, position) => segment.toString() === next.url[position].toString())
      );
    }) && queryKeys.every((key) => from.queryParamMap.get(key) === to.queryParamMap.get(key))
  );
}

/** Recreate an editor when its resource changes, even when Angular matches the same route. */
export function editableRoute(
  ...queryKeys: string[]
): Pick<Route, 'canDeactivate' | 'runGuardsAndResolvers' | 'data'> {
  return {
    canDeactivate: [unsavedChangesGuard],
    runGuardsAndResolvers: (from, to) => !sameContext(from, to, queryKeys),
    data: { editorQueryKeys: queryKeys },
  };
}

@Injectable()
export class ContextRouteReuseStrategy extends BaseRouteReuseStrategy {
  override shouldReuseRoute(
    future: ActivatedRouteSnapshot,
    current: ActivatedRouteSnapshot,
  ): boolean {
    if (!super.shouldReuseRoute(future, current)) return false;
    const keys = future.routeConfig?.data?.['editorQueryKeys'] as readonly string[] | undefined;
    return !keys || sameContext(current, future, keys);
  }
}
