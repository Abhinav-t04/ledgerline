import { isAddress } from "./wallet";

/**
 * Real, public Ethereum mainnet addresses that organisations publish to receive donations.
 * Each entry cites the page where the organisation publishes it, so a reviewer can check it.
 * Used to test live lookups against real chain data without anyone's private wallet.
 */
export interface PublicWallet {
  id: string;
  name: string;
  what: string;
  address: string;
  source: { label: string; url: string };
}

export const PUBLIC_WALLETS: PublicWallet[] = [
  {
    id: "internet-archive",
    name: "Internet Archive",
    what: "Donation address for the non-profit digital library",
    address: "0xFA8E3920daF271daB92Be9B87d9998DDd94FEF08",
    source: { label: "help.archive.org: Do you accept cryptocurrency?", url: "https://help.archive.org/help/do-you-accept-cryptocurrency/" },
  },
  {
    id: "protocol-guild",
    name: "Protocol Guild",
    what: "Vesting contract that funds Ethereum core protocol contributors",
    address: "0x4EA88fa76848a8BBAB72613d4171df1eBcf68399",
    source: { label: "Protocol Guild docs: Donate (mainnet)", url: "https://protocol-guild.readthedocs.io/en/latest/03-donate.html" },
  },
  {
    id: "qubes-os",
    name: "Qubes OS",
    what: "Donation Safe for the security-focused operating system",
    address: "0xDaa04647e8ecb616801F9bE89712771F6D291a0C",
    source: { label: "Qubes OS announcement", url: "https://groups.google.com/g/qubes-project/c/uyE0AX60CmI" },
  },
  {
    id: "ethdev",
    name: "Ethereum Foundation (EthDev)",
    what: "Long-standing Ethereum Foundation address, labelled EthDev on Etherscan",
    address: "0xde0B295669a9FD93d5F28D9Ec85E40f4cb697BAe",
    source: { label: "Etherscan label: Ethereum Foundation", url: "https://goto.etherscan.com/accounts/label/ethereum-foundation" },
  },
];

export const publicWalletsAreValid = () => PUBLIC_WALLETS.every((w) => isAddress(w.address));
