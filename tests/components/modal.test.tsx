import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { ConfirmDialog, Modal } from "@/components/Modal";

const setup = () => {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  render(<ConfirmDialog title="Reset?" message="Are you sure?" confirmLabel="Reset" onConfirm={onConfirm} onCancel={onCancel} />);
  return { onConfirm, onCancel };
};

describe("Modal / ConfirmDialog", () => {
  it("renders an accessible dialog (MODAL-001)", () => {
    setup();
    const dialog = screen.getByRole("dialog", { name: "Reset?" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(screen.getByText("Are you sure?")).toBeInTheDocument();
  });

  it("focuses the autofocus button on open (MODAL-002)", () => {
    setup();
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
  });

  it("focuses the panel when nothing is marked autofocus (MODAL-002)", () => {
    render(<Modal title="Plain" onClose={() => {}}>body</Modal>);
    expect(screen.getByRole("dialog")).toHaveFocus();
  });

  it("returns focus to the opener on close (MODAL-003)", async () => {
    function Host() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button onClick={() => setOpen(true)}>Open</button>
          {open && <ConfirmDialog title="T" message="m" confirmLabel="Go" onConfirm={() => {}} onCancel={() => setOpen(false)} />}
        </>
      );
    }
    render(<Host />);
    const opener = screen.getByRole("button", { name: "Open" });
    await userEvent.click(opener);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it("closes on Escape (MODAL-004)", async () => {
    const { onCancel } = setup();
    await userEvent.keyboard("{Escape}");
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("closes on backdrop mousedown but not on panel mousedown (MODAL-005)", async () => {
    const { onCancel } = setup();
    await userEvent.pointer({ keys: "[MouseLeft>]", target: screen.getByRole("dialog") });
    expect(onCancel).not.toHaveBeenCalled();
    await userEvent.pointer({ keys: "[MouseLeft>]", target: screen.getByRole("dialog").parentElement! });
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("closes with the X button (MODAL-006)", async () => {
    const { onCancel } = setup();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("calls confirm and cancel exactly once (MODAL-007)", async () => {
    const { onConfirm, onCancel } = setup();
    await userEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("omits the footer when none is given (MODAL-010)", () => {
    render(<Modal title="No footer" onClose={() => {}}>body</Modal>);
    expect(screen.queryByRole("button", { name: "Cancel" })).not.toBeInTheDocument();
  });

  // Documents BUG-03: an unstable onClose re-runs the effect and steals focus back.
  it("pulls focus back to Cancel when the parent re-renders with a new onClose (BUG-03)", async () => {
    function Host() {
      const [n, setN] = useState(0);
      return (
        <>
          <button onClick={() => setN(n + 1)}>Rerender</button>
          <ConfirmDialog title="T" message="m" confirmLabel="Go" onConfirm={() => {}} onCancel={() => void n} />
        </>
      );
    }
    render(<Host />);
    const confirm = screen.getByRole("button", { name: "Go" });
    confirm.focus();
    expect(confirm).toHaveFocus();
    screen.getByRole("button", { name: "Rerender" }).click();
    await screen.findByRole("button", { name: "Cancel" });
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
  });
});
