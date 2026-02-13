import { NearStakingClient, StakingProtocol } from './near-client.js';

describe('NearStakingClient', () => {
  let client: NearStakingClient;

  beforeAll(async () => {
    client = new NearStakingClient('mainnet');
    await client.connect();
  });

  describe('constructor', () => {
    it('should create client with default mainnet config', () => {
      const c = new NearStakingClient();
      expect(c).toBeInstanceOf(NearStakingClient);
    });

    it('should create client with testnet config', () => {
      const c = new NearStakingClient('testnet');
      expect(c).toBeInstanceOf(NearStakingClient);
    });
  });

  describe('getPoolStats', () => {
    it('should return stats for meta-pool', async () => {
      const stats = await client.getPoolStats('meta-pool');
      
      expect(stats).toHaveProperty('protocol', 'meta-pool');
      expect(stats).toHaveProperty('contractId', 'meta-pool.near');
      expect(stats).toHaveProperty('totalStaked');
      expect(stats).toHaveProperty('exchangeRate');
      expect(stats).toHaveProperty('apy');
      expect(stats).toHaveProperty('tvlNear');
      expect(stats).toHaveProperty('fee');
      expect(stats).toHaveProperty('validatorCount');
      expect(typeof stats.apy).toBe('number');
    });

    it('should return stats for linear', async () => {
      const stats = await client.getPoolStats('linear');
      
      expect(stats).toHaveProperty('protocol', 'linear');
      expect(stats).toHaveProperty('contractId', 'linear-protocol.near');
      expect(stats).toHaveProperty('totalStaked');
      expect(stats).toHaveProperty('exchangeRate');
      expect(stats).toHaveProperty('apy');
      expect(stats).toHaveProperty('tvlNear');
      expect(stats).toHaveProperty('fee');
    });

    it('should have valid exchange rate format', async () => {
      const stats = await client.getPoolStats('meta-pool');
      const rate = parseFloat(stats.exchangeRate);
      
      // Exchange rate should be a positive number (defaults to ~1.08 if RPC fails)
      expect(rate).toBeGreaterThanOrEqual(1.0);
      expect(rate).toBeLessThan(100); // Reasonable bound
    });
  });

  describe('getStakingInfo', () => {
    it('should return staking info for non-existent account', async () => {
      const info = await client.getStakingInfo('meta-pool', 'nonexistent.near');
      
      expect(info).toHaveProperty('protocol', 'meta-pool');
      expect(info).toHaveProperty('accountId', 'nonexistent.near');
      expect(info).toHaveProperty('stakedBalance');
      expect(info).toHaveProperty('liquidTokenBalance');
      expect(info).toHaveProperty('pendingWithdrawal');
      expect(info).toHaveProperty('withdrawableBalance');
      expect(info).toHaveProperty('epochsUntilWithdrawable');
    });

    it('should return staking info for linear protocol', async () => {
      const info = await client.getStakingInfo('linear', 'test.near');
      
      expect(info).toHaveProperty('protocol', 'linear');
      expect(info).toHaveProperty('accountId', 'test.near');
    });
  });

  describe('listValidators', () => {
    it('should return validator list for meta-pool', async () => {
      const validators = await client.listValidators('meta-pool');
      
      expect(Array.isArray(validators)).toBe(true);
      
      if (validators.length > 0) {
        const validator = validators[0];
        expect(validator).toHaveProperty('accountId');
        expect(validator).toHaveProperty('stake');
        expect(validator).toHaveProperty('weight');
        expect(validator).toHaveProperty('active');
      }
    });

    it('should return validator list for linear', async () => {
      const validators = await client.listValidators('linear');
      
      expect(Array.isArray(validators)).toBe(true);
    });
  });

  describe('stake', () => {
    it('should return stake transaction data for meta-pool', async () => {
      const result = await client.stake('meta-pool', 'test.near', '10');
      
      expect(result).toHaveProperty('success', true);
      expect(result).toHaveProperty('protocol', 'meta-pool');
      expect(result).toHaveProperty('amountStaked', '10');
      expect(result).toHaveProperty('liquidTokensReceived');
      expect(result).toHaveProperty('message');
      expect(result.message).toContain('meta-pool.near');
      expect(result.message).toContain('deposit_and_stake');
    });

    it('should return stake transaction data for linear', async () => {
      const result = await client.stake('linear', 'test.near', '5');
      
      expect(result).toHaveProperty('success', true);
      expect(result).toHaveProperty('protocol', 'linear');
      expect(result).toHaveProperty('amountStaked', '5');
      expect(result.message).toContain('linear-protocol.near');
    });

    it('should calculate correct liquid token amount', async () => {
      const stats = await client.getPoolStats('meta-pool');
      const result = await client.stake('meta-pool', 'test.near', '100');
      
      const exchangeRate = parseFloat(stats.exchangeRate);
      const expectedTokens = 100 / exchangeRate;
      const actualTokens = parseFloat(result.liquidTokensReceived);
      
      // Both should be valid numbers
      expect(exchangeRate).toBeGreaterThan(0);
      expect(actualTokens).toBeGreaterThan(0);
      
      // Allow small floating point difference
      expect(Math.abs(actualTokens - expectedTokens)).toBeLessThan(0.01);
    });
  });

  describe('unstake', () => {
    it('should return unstake transaction data', async () => {
      const result = await client.unstake('meta-pool', 'test.near', '10');
      
      expect(result).toHaveProperty('success', true);
      expect(result).toHaveProperty('protocol', 'meta-pool');
      expect(result).toHaveProperty('amountUnstaked', '10');
      expect(result).toHaveProperty('nearToReceive');
      expect(result).toHaveProperty('epochsUntilWithdrawable');
      expect(result).toHaveProperty('estimatedWithdrawalDate');
      expect(result.epochsUntilWithdrawable).toBe(4);
    });

    it('should return unstake data for linear', async () => {
      const result = await client.unstake('linear', 'test.near', '5');
      
      expect(result).toHaveProperty('success', true);
      expect(result).toHaveProperty('protocol', 'linear');
      expect(result.message).toContain('LiNEAR');
    });
  });

  describe('withdraw', () => {
    it('should return withdraw transaction data', async () => {
      const result = await client.withdraw('meta-pool', 'test.near');
      
      expect(result).toHaveProperty('success', true);
      expect(result).toHaveProperty('protocol', 'meta-pool');
      expect(result).toHaveProperty('amountWithdrawn');
      expect(result).toHaveProperty('message');
      expect(result.message).toContain('withdraw_all');
    });
  });
});

describe('Protocol validation', () => {
  const protocols: StakingProtocol[] = ['meta-pool', 'linear'];

  it.each(protocols)('%s should be a valid protocol', (protocol) => {
    expect(['meta-pool', 'linear']).toContain(protocol);
  });
});

describe('Edge cases', () => {
  let client: NearStakingClient;

  beforeAll(async () => {
    client = new NearStakingClient('mainnet');
    await client.connect();
  });

  it('should handle very small stake amounts', async () => {
    const result = await client.stake('meta-pool', 'test.near', '0.000001');
    expect(result.success).toBe(true);
    expect(result.amountStaked).toBe('0.000001');
  });

  it('should handle very large stake amounts', async () => {
    const result = await client.stake('meta-pool', 'test.near', '1000000');
    expect(result.success).toBe(true);
    expect(result.amountStaked).toBe('1000000');
  });
});
