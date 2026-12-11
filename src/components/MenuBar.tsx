import React, { useEffect, useRef } from 'react';
import type { Rect, SceneLayout } from '../constants/layout';
import { rectToPercentStyle } from '../constants/rectStyle';
import type { MenuId, VisualConfig } from '../types/station';

interface MenuItemAction {
  id: string;
  label: string;
  shortcut?: string;
  checked?: boolean;
  disabled?: boolean;
  separator?: boolean;
  onSelect?: () => void;
}

interface MenuBarProps {
  menuItems: SceneLayout['menuItems'];
  activeMenu: MenuId | null;
  config: VisualConfig;
  hasAudio: boolean;
  isFullscreen: boolean;
  onToggleMenu: (menu: MenuId | null) => void;
  onOpenAudio: () => void;
  onEject: () => void;
  onOpenTrackInfo: () => void;
  onToggleWaveform: () => void;
  onToggleEqualizer: () => void;
  onToggleArtwork: () => void;
  onToggleDinoRunner: () => void;
  onToggleFullscreen: () => void;
  onFocusCustomization: () => void;
  onOpenVizSettings: () => void;
  onOpenExportSettings: () => void;
  onOpenAbout: () => void;
  onOpenShortcuts: () => void;
}

export const MenuBar: React.FC<MenuBarProps> = ({
  menuItems,
  activeMenu,
  config,
  hasAudio,
  isFullscreen,
  onToggleMenu,
  onOpenAudio,
  onEject,
  onOpenTrackInfo,
  onToggleWaveform,
  onToggleEqualizer,
  onToggleArtwork,
  onToggleDinoRunner,
  onToggleFullscreen,
  onFocusCustomization,
  onOpenVizSettings,
  onOpenExportSettings,
  onOpenAbout,
  onOpenShortcuts,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!activeMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onToggleMenu(null);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [activeMenu, onToggleMenu]);

  const menus: Record<MenuId, { rect: Rect; label: string; items: MenuItemAction[] }> = {
    disc: {
      rect: menuItems.disc,
      label: 'Disc',
      items: [
        { id: 'open', label: 'Open Audio File...', shortcut: 'O', onSelect: onOpenAudio },
        { id: 'eject', label: 'Eject / Unload Track', disabled: !hasAudio, onSelect: onEject },
        { id: 'sep1', label: '', separator: true },
        { id: 'info', label: 'View Track Information...', onSelect: onOpenTrackInfo },
      ],
    },
    view: {
      rect: menuItems.view,
      label: 'View',
      items: [
        {
          id: 'wave',
          label: 'Horizontal Waveform',
          checked: config.showWaveform,
          onSelect: onToggleWaveform,
        },
        {
          id: 'eq',
          label: 'Pixelated Equalizer',
          checked: config.showEqualizer,
          onSelect: onToggleEqualizer,
        },
        {
          id: 'art',
          label: 'Album Artwork',
          checked: config.showAlbumArtwork,
          onSelect: onToggleArtwork,
        },
        {
          id: 'dino',
          label: 'Dino Runner Loop',
          checked: config.showDinoRunner,
          onSelect: onToggleDinoRunner,
        },
        { id: 'sep2', label: '', separator: true },
        {
          id: 'fs',
          label: 'Fullscreen Preview',
          shortcut: 'F',
          checked: isFullscreen,
          onSelect: onToggleFullscreen,
        },
      ],
    },
    options: {
      rect: menuItems.options,
      label: 'Options',
      items: [
        { id: 'theme', label: 'Theme Customization...', onSelect: onFocusCustomization },
        { id: 'viz', label: 'Visualization Settings...', onSelect: onOpenVizSettings },
        { id: 'export', label: 'Export Settings...', onSelect: onOpenExportSettings },
      ],
    },
    help: {
      rect: menuItems.help,
      label: 'Help',
      items: [
        { id: 'shortcuts', label: 'Keyboard Shortcuts...', onSelect: onOpenShortcuts },
        { id: 'sep3', label: '', separator: true },
        { id: 'about', label: 'About Life Ah Visualizer...', onSelect: onOpenAbout },
      ],
    },
  };

  return (
    <div ref={containerRef} className="pointer-events-none">
      {(Object.keys(menus) as MenuId[]).map((menuKey) => {
        const menu = menus[menuKey];
        const isOpen = activeMenu === menuKey;
        const dropdownStyle = rectToPercentStyle({
          x: menu.rect.x,
          y: menu.rect.y + menu.rect.h + 2,
          w: 280,
          h: 10,
        });

        return (
          <React.Fragment key={menuKey}>
            <button
              type="button"
              aria-label={`${menu.label} Menu`}
              aria-expanded={isOpen}
              style={rectToPercentStyle(menu.rect)}
              className="pointer-events-auto bg-transparent border-0 p-0 cursor-pointer focus:outline-none"
              onClick={() => onToggleMenu(isOpen ? null : menuKey)}
              onMouseEnter={() => {
                if (activeMenu && activeMenu !== menuKey) {
                  onToggleMenu(menuKey);
                }
              }}
            />
            {isOpen && (
              <div
                style={{
                  left: dropdownStyle.left,
                  top: dropdownStyle.top,
                  minWidth: '215px',
                  backgroundColor: '#C0C0C0',
                  borderTop: '2px solid #FFFFFF',
                  borderLeft: '2px solid #FFFFFF',
                  borderRight: '2px solid #000000',
                  borderBottom: '2px solid #000000',
                  boxShadow:
                    'inset 1px 1px 0 #DFDFDF, inset -1px -1px 0 #808080, 2px 2px 0 rgba(0,0,0,0.4)',
                }}
                className="pointer-events-auto absolute z-40 py-1 text-black select-none text-[12px]"
              >
                {menu.items.map((item) =>
                  item.separator ? (
                    <div
                      key={item.id}
                      className="my-1 mx-1 border-t border-[#808080] border-b border-b-white h-0"
                    />
                  ) : (
                    <button
                      key={item.id}
                      type="button"
                      disabled={item.disabled}
                      onClick={() => {
                        onToggleMenu(null);
                        item.onSelect?.();
                      }}
                      className={`w-full px-3 py-1 flex items-center justify-between text-left border-0 ${
                        item.disabled
                          ? 'text-[#808080] cursor-not-allowed'
                          : 'text-black hover:bg-[#000080] hover:text-white cursor-pointer'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span className="w-3 inline-block font-bold">
                          {item.checked ? '✓' : ''}
                        </span>
                        <span>{item.label}</span>
                      </span>
                      {item.shortcut && (
                        <span className="ml-4 opacity-75 text-[11px]">{item.shortcut}</span>
                      )}
                    </button>
                  )
                )}
              </div>
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};
