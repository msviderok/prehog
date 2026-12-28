import { render } from "solid-js/web";
import {
  ToolButton,
  ToolCheck,
  ToolChoice,
  ToolSection,
  ToolSlider,
} from "../../../src/components/game-ui/EngineToolsUi";
export function tool(part) {
  const node = document.createElement("div");
  node.slot = "tool";
  node.className = "tools";
  document.querySelector("main").append(node);
  const noop = () => {};
  const dispose = render(
    () => (
      <ToolSection title={part}>
        <ToolSlider label="Volume" min={0} max={100} value={65} step={1} onInput={noop} />
        <ToolCheck label="Enabled" checked change={noop} />
        <ToolChoice
          value="A"
          options={[
            ["A", "A"],
            ["B", "B"],
          ]}
          label="Choice"
          change={noop}
        />
        <ToolButton>Reset</ToolButton>
      </ToolSection>
    ),
    node,
  );
  return () => {
    dispose();
    node.remove();
  };
}
