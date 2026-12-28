/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { For, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { ChevronRight } from "lucide";
import {
  Tree,
  TreeGroup,
  TreeItem,
  TreeItemIndicator,
  TreeItemLabel,
  type TreeMode,
  type TreeProps,
} from "@ui-sdk/solid/tree";
import type { TreeNode } from "../../logic/tree-nodes";
import { icon } from "./Controls";

export type { TreeNode };
type Renderers<T> = {
  renderIcon?: (node: TreeNode<T>, expanded: boolean) => JSX.Element;
  renderLabel?: (node: TreeNode<T>, expanded: boolean) => JSX.Element;
  renderMeta?: (node: TreeNode<T>) => JSX.Element;
  /** What the row itself listens to and shows. */
  rowProps?: (
    node: TreeNode<T>,
  ) => Omit<JSX.HTMLAttributes<HTMLSpanElement>, "style" | "class" | "children">;
};

function TreeNodes<T>(props: Renderers<T> & { nodes: readonly TreeNode<T>[] }) {
  return (
    <For each={props.nodes} keyed={(node) => node.value}>
      {(node) => {
        const isBranch = () => node().children !== undefined;
        return (
          <TreeItem value={node().value} branch={isBranch()} disabled={node().disabled}>
            <TreeItemLabel {...props.rowProps?.(node())} class="tree-row">
              {(state) => (
                <>
                  <Show
                    when={isBranch()}
                    fallback={<span class="tree-spacer" aria-hidden="true" />}
                  >
                    <TreeItemIndicator class="tree-ind">{icon(ChevronRight)}</TreeItemIndicator>
                  </Show>
                  <Show when={props.renderIcon}>
                    {(render) => <span class="tree-ico">{render()(node(), state.expanded)}</span>}
                  </Show>
                  <Show
                    when={props.renderLabel}
                    fallback={<span class="tree-name">{node().label}</span>}
                  >
                    {(render) => <>{render()(node(), state.expanded)}</>}
                  </Show>
                  <Show when={props.renderMeta}>
                    {(render) => <span class="tree-meta">{render()(node())}</span>}
                  </Show>
                </>
              )}
            </TreeItemLabel>
            <Show when={node().children}>
              {(children) => (
                <TreeGroup class="tree-group">
                  <TreeNodes
                    nodes={children()}
                    renderIcon={props.renderIcon}
                    renderLabel={props.renderLabel}
                    renderMeta={props.renderMeta}
                    rowProps={props.rowProps}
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

/** Rows are told apart by their value, so one that changes keeps its place and the focus. */
export function FileTree<T>(
  props: Renderers<T> & {
    label: string;
    nodes: readonly TreeNode<T>[];
    value?: string | null;
    /** Instead of `value`: several can be selected. */
    values?: string[];
    /** Answers false if it stays as it is. */
    onValuesChange?: (values: string[], event: Event | undefined) => boolean;
    expanded: string[];
    onExpandedChange: (expanded: string[]) => void;
    onValueChange?: (value: string | null) => void;
    onAction?: (value: string) => void;
    onHighlight?: (value: string) => void;
  },
) {
  const selection = (): Partial<TreeProps<TreeMode>> =>
    props.values
      ? {
          mode: "multiple",
          value: props.values,
          onValueChange: (next, { event, cancel }) => {
            if (props.onValuesChange?.([...(next as string[])], event) === false) cancel();
          },
        }
      : {
          value: props.value,
          onValueChange: (next) => props.onValueChange?.(typeof next === "string" ? next : null),
        };
  return (
    <Tree<TreeMode>
      class="tree"
      aria-label={props.label}
      expandOnPress
      {...selection()}
      expanded={props.expanded}
      onExpandedChange={(next) => props.onExpandedChange([...next])}
      onAction={(value) => props.onAction?.(value)}
      onHighlight={(value) => props.onHighlight?.(value)}
    >
      <TreeNodes
        nodes={props.nodes}
        renderIcon={props.renderIcon}
        renderLabel={props.renderLabel}
        renderMeta={props.renderMeta}
        rowProps={props.rowProps}
      />
    </Tree>
  );
}
