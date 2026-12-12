import { Menu, MenuOptions } from "@tauri-apps/api/menu";

/** A native context menu; given a function, the items are made at each right-click, so they
 * can depend on what was clicked. */
export function useContextMenu(options: MenuOptions | (() => MenuOptions)) {
    const onContextMenu = async (e: MouseEvent) => {
        e.preventDefault();
        const menu = await Menu.new(
            typeof options === "function" ? options() : options,
        );
        menu.popup();
    };
    return onContextMenu;
}
