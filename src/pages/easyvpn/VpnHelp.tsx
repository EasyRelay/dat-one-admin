import { QuestionCircleOutlined } from '@ant-design/icons';
import { Popover, Segmented } from 'antd';
import { setVpnLang, useVpnLang, type VpnLang } from './vpnI18n';

/** "English | O'zbekcha" at the top of the VPN page. */
export function VpnLangSwitch() {
  const lang = useVpnLang();
  return (
    <Segmented<VpnLang>
      size="small"
      value={lang}
      onChange={setVpnLang}
      options={[
        { label: 'English', value: 'en' },
        { label: "O'zbekcha", value: 'uz' },
      ]}
    />
  );
}

/** A round ? next to a section title: hover or click for what the page is. */
export function SectionHelp({ text }: { text: string }) {
  return (
    <Popover content={<div style={{ maxWidth: 380, lineHeight: 1.5 }}>{text}</div>} trigger={['hover', 'click']} placement="bottomLeft">
      <QuestionCircleOutlined style={{ cursor: 'help', opacity: 0.6, marginLeft: 6 }} aria-label="What is this page?" />
    </Popover>
  );
}
