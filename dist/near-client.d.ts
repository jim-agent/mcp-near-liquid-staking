export type StakingProtocol = 'meta-pool' | 'linear';
export interface StakingPosition {
    protocol: StakingProtocol;
    accountId: string;
    stakedBalance: string;
    liquidTokenBalance: string;
    pendingWithdrawal: string;
    withdrawableBalance: string;
    epochsUntilWithdrawable: number;
    rewards: string;
}
export interface PoolStats {
    protocol: StakingProtocol;
    contractId: string;
    totalStaked: string;
    totalShares: string;
    exchangeRate: string;
    apy: number;
    tvlNear: string;
    tvlUsd: string | null;
    fee: number;
    validatorCount: number;
    lastUpdate: string;
}
export interface ValidatorInfo {
    accountId: string;
    stake: string;
    weight: number;
    active: boolean;
}
export interface StakeResult {
    success: boolean;
    protocol: StakingProtocol;
    amountStaked: string;
    liquidTokensReceived: string;
    transactionHash: string | null;
    message: string;
}
export interface UnstakeResult {
    success: boolean;
    protocol: StakingProtocol;
    amountUnstaked: string;
    nearToReceive: string;
    epochsUntilWithdrawable: number;
    estimatedWithdrawalDate: string;
    transactionHash: string | null;
    message: string;
}
export interface WithdrawResult {
    success: boolean;
    protocol: StakingProtocol;
    amountWithdrawn: string;
    transactionHash: string | null;
    message: string;
}
export declare class NearStakingClient {
    private near;
    private networkId;
    constructor(networkId?: string);
    connect(): Promise<void>;
    private getContractId;
    private ensureConnected;
    private yoctoToNear;
    private nearToYocto;
    stake(protocol: StakingProtocol, accountId: string, amount: string): Promise<StakeResult>;
    unstake(protocol: StakingProtocol, accountId: string, amount: string): Promise<UnstakeResult>;
    withdraw(protocol: StakingProtocol, accountId: string): Promise<WithdrawResult>;
    getStakingInfo(protocol: StakingProtocol, accountId: string): Promise<StakingPosition>;
    getPoolStats(protocol: StakingProtocol): Promise<PoolStats>;
    listValidators(protocol: StakingProtocol): Promise<ValidatorInfo[]>;
}
export default NearStakingClient;
//# sourceMappingURL=near-client.d.ts.map