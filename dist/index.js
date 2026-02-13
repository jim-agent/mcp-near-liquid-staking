#!/usr/bin/env node
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema, } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { NearStakingClient } from './near-client.js';
// Tool schemas
const StakeSchema = z.object({
    protocol: z.enum(['meta-pool', 'linear']).describe('Liquid staking protocol to use'),
    amount: z.string().describe('Amount of NEAR to stake (in NEAR units)'),
    accountId: z.string().describe('NEAR account ID'),
});
const UnstakeSchema = z.object({
    protocol: z.enum(['meta-pool', 'linear']).describe('Protocol to unstake from'),
    amount: z.string().describe('Amount to unstake (in stNEAR/LiNEAR units)'),
    accountId: z.string().describe('NEAR account ID'),
});
const WithdrawSchema = z.object({
    protocol: z.enum(['meta-pool', 'linear']).describe('Protocol to withdraw from'),
    accountId: z.string().describe('NEAR account ID'),
});
const StakingInfoSchema = z.object({
    protocol: z.enum(['meta-pool', 'linear']).describe('Protocol to query'),
    accountId: z.string().describe('NEAR account ID to check'),
});
const PoolStatsSchema = z.object({
    protocol: z.enum(['meta-pool', 'linear']).describe('Protocol to query'),
});
const ValidatorsSchema = z.object({
    protocol: z.enum(['meta-pool', 'linear']).describe('Protocol to query validators for'),
});
// Tool definitions
const tools = [
    {
        name: 'stake_near',
        description: 'Stake NEAR tokens on Meta Pool or Linear to receive liquid staking tokens (stNEAR or LiNEAR)',
        inputSchema: {
            type: 'object',
            properties: {
                protocol: {
                    type: 'string',
                    enum: ['meta-pool', 'linear'],
                    description: 'Liquid staking protocol to use',
                },
                amount: {
                    type: 'string',
                    description: 'Amount of NEAR to stake (in NEAR units)',
                },
                accountId: {
                    type: 'string',
                    description: 'NEAR account ID',
                },
            },
            required: ['protocol', 'amount', 'accountId'],
        },
    },
    {
        name: 'unstake',
        description: 'Request unstaking of liquid staking tokens. Initiates the unstaking process which has a waiting period.',
        inputSchema: {
            type: 'object',
            properties: {
                protocol: {
                    type: 'string',
                    enum: ['meta-pool', 'linear'],
                    description: 'Protocol to unstake from',
                },
                amount: {
                    type: 'string',
                    description: 'Amount to unstake (in stNEAR/LiNEAR units)',
                },
                accountId: {
                    type: 'string',
                    description: 'NEAR account ID',
                },
            },
            required: ['protocol', 'amount', 'accountId'],
        },
    },
    {
        name: 'withdraw',
        description: 'Withdraw NEAR after the unstaking period is complete',
        inputSchema: {
            type: 'object',
            properties: {
                protocol: {
                    type: 'string',
                    enum: ['meta-pool', 'linear'],
                    description: 'Protocol to withdraw from',
                },
                accountId: {
                    type: 'string',
                    description: 'NEAR account ID',
                },
            },
            required: ['protocol', 'accountId'],
        },
    },
    {
        name: 'get_staking_info',
        description: "Get user's staking position including staked amount, rewards, and pending withdrawals",
        inputSchema: {
            type: 'object',
            properties: {
                protocol: {
                    type: 'string',
                    enum: ['meta-pool', 'linear'],
                    description: 'Protocol to query',
                },
                accountId: {
                    type: 'string',
                    description: 'NEAR account ID to check',
                },
            },
            required: ['protocol', 'accountId'],
        },
    },
    {
        name: 'get_pool_stats',
        description: 'Get pool statistics including APY, TVL, total staked, and fees',
        inputSchema: {
            type: 'object',
            properties: {
                protocol: {
                    type: 'string',
                    enum: ['meta-pool', 'linear'],
                    description: 'Protocol to query',
                },
            },
            required: ['protocol'],
        },
    },
    {
        name: 'list_validators',
        description: 'List validators used by the staking pool',
        inputSchema: {
            type: 'object',
            properties: {
                protocol: {
                    type: 'string',
                    enum: ['meta-pool', 'linear'],
                    description: 'Protocol to query validators for',
                },
            },
            required: ['protocol'],
        },
    },
];
async function main() {
    const client = new NearStakingClient();
    await client.connect();
    const server = new Server({
        name: 'mcp-near-liquid-staking',
        version: '1.0.0',
    }, {
        capabilities: {
            tools: {},
        },
    });
    // List tools handler
    server.setRequestHandler(ListToolsRequestSchema, async () => {
        return { tools };
    });
    // Call tool handler
    server.setRequestHandler(CallToolRequestSchema, async (request) => {
        const { name, arguments: args } = request.params;
        try {
            switch (name) {
                case 'stake_near': {
                    const { protocol, amount, accountId } = StakeSchema.parse(args);
                    const result = await client.stake(protocol, accountId, amount);
                    return {
                        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
                    };
                }
                case 'unstake': {
                    const { protocol, amount, accountId } = UnstakeSchema.parse(args);
                    const result = await client.unstake(protocol, accountId, amount);
                    return {
                        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
                    };
                }
                case 'withdraw': {
                    const { protocol, accountId } = WithdrawSchema.parse(args);
                    const result = await client.withdraw(protocol, accountId);
                    return {
                        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
                    };
                }
                case 'get_staking_info': {
                    const { protocol, accountId } = StakingInfoSchema.parse(args);
                    const result = await client.getStakingInfo(protocol, accountId);
                    return {
                        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
                    };
                }
                case 'get_pool_stats': {
                    const { protocol } = PoolStatsSchema.parse(args);
                    const result = await client.getPoolStats(protocol);
                    return {
                        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
                    };
                }
                case 'list_validators': {
                    const { protocol } = ValidatorsSchema.parse(args);
                    const result = await client.listValidators(protocol);
                    return {
                        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
                    };
                }
                default:
                    throw new Error(`Unknown tool: ${name}`);
            }
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            return {
                content: [{ type: 'text', text: `Error: ${errorMessage}` }],
                isError: true,
            };
        }
    });
    // Start server
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error('MCP NEAR Liquid Staking server running on stdio');
}
main().catch(console.error);
//# sourceMappingURL=index.js.map