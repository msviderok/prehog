/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { For, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { ChevronRight } from "lucide";
import { Tree, TreeGroup, TreeItem, TreeItemIndicator, TreeItemLabel } from "@ui-sdk/solid/tree";
import { icon } from "./Controls";

export type TreeNode<T = undefined> = {
  value: string;
  label: string;
  data?: T;
  children?: TreeNode<T>[];
  disabled?: boolean;
};

function TreeNodes<T>(props: {
  nodes: readonly TreeNode<T>[];
  renderIcon?: (node: TreeNode<T>, expanded: boolean) => JSX.Element;
  renderLabel?: (node: TreeNode<T>, expanded: boolean) => JSX.Element;
  renderMeta?: (node: TreeNode<T>) => JSX.Element;
}) {
  return (
    <For each={props.nodes}>
      {(node) => {
        const isBranch = () => node.children !== undefined;
        return (
          <TreeItem value={node.value} branch={isBranch()} disabled={node.disabled}>
            <TreeItemLabel class="tree-row">
              {(state) => (
                <>
                  <Show
                    when={isBranch()}
                    fallback={<span class="tree-spacer" aria-hidden="true" />}
                  >
                    <TreeItemIndicator class="tree-ind">{icon(ChevronRight)}</TreeItemIndicator>
                  </Show>
                  <Show when={props.renderIcon}>
                    {(render) => <span class="tree-ico">{render()(node, state.expanded)}</span>}
                  </Show>
                  <Show
                    when={props.renderLabel}
                    fallback={<span class="tree-name">{node.label}</span>}
                  >
                    {(render) => render()(node, state.expanded)}
                  </Show>
                  <Show when={props.renderMeta}>
                    {(render) => <span class="tree-meta">{render()(node)}</span>}
                  </Show>
                </>
              )}
            </TreeItemLabel>
            <Show when={node.children}>
              {(children) => (
                <TreeGroup class="tree-group">
                  <TreeNodes
                    nodes={children()}
                    renderIcon={props.renderIcon}
                    renderLabel={props.renderLabel}
                    renderMeta={props.renderMeta}
                  />
                </TreeGroup>
              )}
            </Show>
          </TreeItem>
        );
      }}
    </For>
  );
}

export function FileTree<T>(props: {
  label: string;
  nodes: readonly TreeNode<T>[];
  value?: string | null;
  defaultExpanded?: string[];
  onValueChange?: (value: string | null) => void;
  onAction?: (value: string) => void;
  renderIcon?: (node: TreeNode<T>, expanded: boolean) => JSX.Element;
  renderLabel?: (node: TreeNode<T>, expanded: boolean) => JSX.Element;
  renderMeta?: (node: TreeNode<T>) => JSX.Element;
}) {
  return (
    <Tree
      class="tree"
      aria-label={props.label}
      expandOnPress
      value={props.value}
      defaultExpanded={props.defaultExpanded}
      onValueChange={(next) => props.onValueChange?.(typeof next === "string" ? next : null)}
      onAction={(value) => props.onAction?.(value)}
    >
      <TreeNodes
        nodes={props.nodes}
        renderIcon={props.renderIcon}
        renderLabel={props.renderLabel}
        renderMeta={props.renderMeta}
      />
    </Tree>
  );
}
