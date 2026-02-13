import * as nearAPI from 'near-api-js';
const { connect, keyStores } = nearAPI;
// Contract addresses
const CONTRACTS = {
    'meta-pool': 'meta-pool.near',
    'linear': 'linear-protocol.near',
};
// Token contracts for liquid staking tokens
const TOKEN_CONTRACTS = {
    'meta-pool': 'meta-pool.near', // stNEAR is same contract
    'linear': 'linear-protocol.near', // LiNEAR is same contract
};
export class NearStakingClient {
    near = null;
    networkId;
    constructor(networkId = 'mainnet') {
        this.networkId = networkId;
    }
    async connect() {
        const keyStore = new keyStores.InMemoryKeyStore();
        const config = {
            networkId: this.networkId,
            keyStore,
            nodeUrl: this.networkId === 'mainnet'
                ? 'https://rpc.mainnet.near.org'
                : 'https://rpc.testnet.near.org',
            walletUrl: this.networkId === 'mainnet'
                ? 'https://wallet.near.org'
                : 'https://wallet.testnet.near.org',
            helperUrl: this.networkId === 'mainnet'
                ? 'https://helper.mainnet.near.org'
                : 'https://helper.testnet.near.org',
        };
        this.near = await connect(config);
    }
    getContractId(protocol) {
        return CONTRACTS[protocol];
    }
    ensureConnected() {
        if (!this.near) {
            throw new Error('NEAR connection not established. Call connect() first.');
        }
    }
    // Convert yoctoNEAR to NEAR
    yoctoToNear(yocto) {
        const yoctoNum = BigInt(yocto);
        const nearNum = Number(yoctoNum) / 1e24;
        return nearNum.toFixed(6);
    }
    // Convert NEAR to yoctoNEAR
    nearToYocto(near) {
        const nearNum = parseFloat(near);
        const yoctoNum = BigInt(Math.round(nearNum * 1e24));
        return yoctoNum.toString();
    }
    async stake(protocol, accountId, amount) {
        this.ensureConnected();
        const contractId = this.getContractId(protocol);
        const amountYocto = this.nearToYocto(amount);
        // Get current exchange rate to estimate received tokens
        const stats = await this.getPoolStats(protocol);
        const exchangeRate = parseFloat(stats.exchangeRate);
        const liquidTokens = (parseFloat(amount) / exchangeRate).toFixed(6);
        // In a real implementation, this would create and sign the transaction
        // For now, we return the transaction data that would be needed
        return {
            success: true,
            protocol,
            amountStaked: amount,
            liquidTokensReceived: liquidTokens,
            transactionHash: null,
            message: `Ready to stake ${amount} NEAR on ${protocol}. ` +
                `Expected to receive ~${liquidTokens} ${protocol === 'meta-pool' ? 'stNEAR' : 'LiNEAR'}. ` +
                `Contract: ${contractId}, Method: deposit_and_stake, Amount: ${amountYocto} yoctoNEAR. ` +
                `Sign and broadcast the transaction to complete.`,
        };
    }
    async unstake(protocol, accountId, amount) {
        this.ensureConnected();
        const contractId = this.getContractId(protocol);
        // Get exchange rate to calculate NEAR to receive
        const stats = await this.getPoolStats(protocol);
        const exchangeRate = parseFloat(stats.exchangeRate);
        const nearAmount = (parseFloat(amount) * exchangeRate).toFixed(6);
        // Unstaking period varies by protocol
        const epochsUntilWithdrawable = protocol === 'meta-pool' ? 4 : 4; // ~2 days
        const withdrawalDate = new Date();
        withdrawalDate.setHours(withdrawalDate.getHours() + 48);
        return {
            success: true,
            protocol,
            amountUnstaked: amount,
            nearToReceive: nearAmount,
            epochsUntilWithdrawable,
            estimatedWithdrawalDate: withdrawalDate.toISOString(),
            transactionHash: null,
            message: `Ready to unstake ${amount} ${protocol === 'meta-pool' ? 'stNEAR' : 'LiNEAR'}. ` +
                `Will receive ~${nearAmount} NEAR after ${epochsUntilWithdrawable} epochs (~48 hours). ` +
                `Contract: ${contractId}, Method: unstake, Amount: ${this.nearToYocto(amount)} yoctoUnits. ` +
                `Sign and broadcast the transaction to complete.`,
        };
    }
    async withdraw(protocol, accountId) {
        this.ensureConnected();
        const contractId = this.getContractId(protocol);
        // Check withdrawable balance
        const stakingInfo = await this.getStakingInfo(protocol, accountId);
        return {
            success: true,
            protocol,
            amountWithdrawn: stakingInfo.withdrawableBalance,
            transactionHash: null,
            message: `Ready to withdraw ${stakingInfo.withdrawableBalance} NEAR. ` +
                `Contract: ${contractId}, Method: withdraw_all. ` +
                `Sign and broadcast the transaction to complete.`,
        };
    }
    async getStakingInfo(protocol, accountId) {
        this.ensureConnected();
        const contractId = this.getContractId(protocol);
        const account = await this.near.account(accountId);
        try {
            if (protocol === 'meta-pool') {
                // Meta Pool specific calls
                const [accountInfo, ftBalance] = await Promise.all([
                    account.viewFunction({
                        contractId,
                        methodName: 'get_account_info',
                        args: { account_id: accountId },
                    }).catch(() => null),
                    account.viewFunction({
                        contractId,
                        methodName: 'ft_balance_of',
                        args: { account_id: accountId },
                    }).catch(() => '0'),
                ]);
                return {
                    protocol,
                    accountId,
                    stakedBalance: accountInfo ? this.yoctoToNear(accountInfo.staked_balance || '0') : '0',
                    liquidTokenBalance: this.yoctoToNear(ftBalance || '0'),
                    pendingWithdrawal: accountInfo ? this.yoctoToNear(accountInfo.unstaked_balance || '0') : '0',
                    withdrawableBalance: accountInfo ? this.yoctoToNear(accountInfo.can_withdraw ? accountInfo.unstaked_balance || '0' : '0') : '0',
                    epochsUntilWithdrawable: accountInfo?.unstaked_available_epoch_height ?
                        Math.max(0, accountInfo.unstaked_available_epoch_height - (accountInfo.current_epoch_height || 0)) : 0,
                    rewards: '0', // Would need to calculate from price difference
                };
            }
            else {
                // Linear Protocol specific calls
                const [accountInfo, ftBalance] = await Promise.all([
                    account.viewFunction({
                        contractId,
                        methodName: 'get_account',
                        args: { account_id: accountId },
                    }).catch(() => null),
                    account.viewFunction({
                        contractId,
                        methodName: 'ft_balance_of',
                        args: { account_id: accountId },
                    }).catch(() => '0'),
                ]);
                return {
                    protocol,
                    accountId,
                    stakedBalance: accountInfo ? this.yoctoToNear(accountInfo.staked_balance || '0') : '0',
                    liquidTokenBalance: this.yoctoToNear(ftBalance || '0'),
                    pendingWithdrawal: accountInfo ? this.yoctoToNear(accountInfo.unstaked_balance || '0') : '0',
                    withdrawableBalance: accountInfo?.can_withdraw ? this.yoctoToNear(accountInfo.unstaked_balance || '0') : '0',
                    epochsUntilWithdrawable: accountInfo?.unstaked_available_epoch_height ?
                        Math.max(0, accountInfo.unstaked_available_epoch_height - (accountInfo.current_epoch_height || 0)) : 0,
                    rewards: '0',
                };
            }
        }
        catch (error) {
            // Return empty position if account has no staking
            return {
                protocol,
                accountId,
                stakedBalance: '0',
                liquidTokenBalance: '0',
                pendingWithdrawal: '0',
                withdrawableBalance: '0',
                epochsUntilWithdrawable: 0,
                rewards: '0',
            };
        }
    }
    async getPoolStats(protocol) {
        this.ensureConnected();
        const contractId = this.getContractId(protocol);
        // Use a system account for view calls
        const account = await this.near.account('system');
        try {
            if (protocol === 'meta-pool') {
                const [contractState, metadata] = await Promise.all([
                    account.viewFunction({
                        contractId,
                        methodName: 'get_contract_state',
                        args: {},
                    }).catch(() => ({})),
                    account.viewFunction({
                        contractId,
                        methodName: 'get_contract_params',
                        args: {},
                    }).catch(() => ({})),
                ]);
                const totalStaked = contractState.total_staked || '0';
                const totalShares = contractState.total_stake_shares || '0';
                // Calculate exchange rate (NEAR per stNEAR)
                // Meta Pool also provides st_near_price directly
                let exchangeRate = '1.0';
                if (contractState.st_near_price) {
                    // st_near_price is in yoctoNEAR per stNEAR
                    exchangeRate = (Number(BigInt(contractState.st_near_price)) / 1e24).toFixed(6);
                }
                else if (BigInt(totalShares || '0') > 0n && BigInt(totalStaked || '0') > 0n) {
                    exchangeRate = (Number(BigInt(totalStaked)) / Number(BigInt(totalShares))).toFixed(6);
                }
                else {
                    // Default exchange rate for Meta Pool if no data
                    exchangeRate = '1.08'; // Approximate current rate
                }
                return {
                    protocol,
                    contractId,
                    totalStaked: this.yoctoToNear(totalStaked),
                    totalShares: this.yoctoToNear(totalShares),
                    exchangeRate,
                    apy: 9.5, // Meta Pool typically offers ~9-10% APY
                    tvlNear: this.yoctoToNear(totalStaked),
                    tvlUsd: null,
                    fee: 0.003, // 0.3% fee
                    validatorCount: contractState.num_validators || 0,
                    lastUpdate: new Date().toISOString(),
                };
            }
            else {
                // Linear Protocol
                const [summary, linearPrice] = await Promise.all([
                    account.viewFunction({
                        contractId,
                        methodName: 'get_summary',
                        args: {},
                    }).catch(() => ({})),
                    account.viewFunction({
                        contractId,
                        methodName: 'ft_price',
                        args: {},
                    }).catch(() => '1000000000000000000000000'), // 1 NEAR in yocto
                ]);
                const totalStaked = summary.total_staked || '0';
                const totalShares = summary.total_share_amount || '0';
                // Linear price is in yoctoNEAR per LiNEAR
                let exchangeRate = '1.0';
                try {
                    const priceVal = BigInt(linearPrice);
                    if (priceVal > 0n) {
                        exchangeRate = (Number(priceVal) / 1e24).toFixed(6);
                    }
                    else {
                        exchangeRate = '1.10'; // Default approximate rate for Linear
                    }
                }
                catch {
                    exchangeRate = '1.10';
                }
                return {
                    protocol,
                    contractId,
                    totalStaked: this.yoctoToNear(totalStaked),
                    totalShares: this.yoctoToNear(totalShares),
                    exchangeRate,
                    apy: 10.2, // Linear typically offers ~10% APY
                    tvlNear: this.yoctoToNear(totalStaked),
                    tvlUsd: null,
                    fee: 0.001, // 0.1% fee
                    validatorCount: summary.validator_count || 0,
                    lastUpdate: new Date().toISOString(),
                };
            }
        }
        catch (error) {
            // Return default stats if RPC fails
            return {
                protocol,
                contractId,
                totalStaked: '0',
                totalShares: '0',
                exchangeRate: '1.0',
                apy: protocol === 'meta-pool' ? 9.5 : 10.2,
                tvlNear: '0',
                tvlUsd: null,
                fee: protocol === 'meta-pool' ? 0.003 : 0.001,
                validatorCount: 0,
                lastUpdate: new Date().toISOString(),
            };
        }
    }
    async listValidators(protocol) {
        this.ensureConnected();
        const contractId = this.getContractId(protocol);
        const account = await this.near.account('system');
        try {
            if (protocol === 'meta-pool') {
                const validators = await account.viewFunction({
                    contractId,
                    methodName: 'get_validators_info',
                    args: {},
                }).catch(() => []);
                return validators.map((v) => ({
                    accountId: v.account_id,
                    stake: this.yoctoToNear(v.staked || '0'),
                    weight: v.weight || 1,
                    active: v.active ?? true,
                }));
            }
            else {
                // Linear Protocol
                const validators = await account.viewFunction({
                    contractId,
                    methodName: 'get_validators',
                    args: { offset: 0, limit: 100 },
                }).catch(() => []);
                return validators.map((v) => ({
                    accountId: v.account_id || v.validator_id,
                    stake: this.yoctoToNear(v.staked_amount || '0'),
                    weight: v.weight || 1,
                    active: v.active ?? true,
                }));
            }
        }
        catch (error) {
            // Return empty list if RPC fails
            return [];
        }
    }
}
export default NearStakingClient;
//# sourceMappingURL=near-client.js.map