# AI Synopsis Module - Environment Variables Setup

This document describes the environment variables needed for the AI Synopsis module to function properly.

## Required Environment Variables

### Core AI Service
```bash
# OpenAI API key for AI synopsis generation
OPENAI_API_KEY=sk-...
```

### Financial Data APIs

#### News & Market Data APIs
```bash
# MarketAux News API (100 requests/day free tier)
MARKETAUX_API_KEY=your_marketaux_key

# Finnhub Financial Data API (60 requests/minute free tier)
FINNHUB_API_KEY=your_finnhub_key
```

#### Economic Data APIs
```bash
# Trading Economics API (1000 requests/hour paid tier)
TRADING_ECONOMICS_KEY=your_trading_economics_key

# API Ninjas (100,000 requests/month free tier)
API_NINJAS_KEY=your_api_ninjas_key
```

#### Additional Data Sources (Optional)
```bash
# Financial Modeling Prep API
FMP_API_KEY=your_fmp_key

# Alpha Vantage API
ALPHA_VANTAGE_API_KEY=your_alpha_vantage_key

# EOD Historical Data API
EODHD_API_KEY=your_eodhd_key

# FinanceFlow API
FINANCEFLOW_API_KEY=your_financeflow_key
```

## API Provider Setup Instructions

### 1. OpenAI (Required)
1. Visit [OpenAI API](https://platform.openai.com/api-keys)
2. Create an account and add billing information
3. Generate an API key
4. Add to `.env`: `OPENAI_API_KEY=sk-your_key_here`

**Cost**: ~$0.01-0.10 per synopsis generation

### 2. MarketAux News API (Recommended)
1. Visit [MarketAux](https://www.marketaux.com/)
2. Sign up for free account (100 requests/day)
3. Get API key from dashboard
4. Add to `.env`: `MARKETAUX_API_KEY=your_key_here`

**Cost**: Free tier available, paid plans from $9/month

### 3. Finnhub (Recommended)
1. Visit [Finnhub](https://finnhub.io/)
2. Sign up for free account (60 requests/minute)
3. Get API key from dashboard
4. Add to `.env`: `FINNHUB_API_KEY=your_key_here`

**Cost**: Free tier available, paid plans from $9.99/month

### 4. API Ninjas (Optional)
1. Visit [API Ninjas](https://api.api-ninjas.com/)
2. Sign up for free account (100,000 requests/month)
3. Get API key from dashboard
4. Add to `.env`: `API_NINJAS_KEY=your_key_here`

**Cost**: Free tier available, paid plans from $10/month

### 5. Trading Economics (Optional)
1. Visit [Trading Economics](https://tradingeconomics.com/api/)
2. Sign up for paid account (no free tier for API)
3. Get API key from dashboard
4. Add to `.env`: `TRADING_ECONOMICS_KEY=your_key_here`

**Cost**: Paid plans from $50/month

## Environment Setup

### Development
Create a `.env` file in the root directory:
```bash
# Copy from the examples above
OPENAI_API_KEY=sk-...
MARKETAUX_API_KEY=your_key
FINNHUB_API_KEY=your_key
API_NINJAS_KEY=your_key
# ... other optional keys
```

### Production
Set environment variables in your hosting platform:
- Vercel: Use the dashboard or `vercel env`
- Heroku: Use `heroku config:set`
- AWS: Use Parameter Store or environment variables
- Docker: Use docker-compose.yml environment section

## API Rate Limits & Quotas

| Provider | Free Tier Limit | Rate Limit | Notes |
|----------|----------------|------------|-------|
| OpenAI | Pay-per-use | 3,500 RPM | Required for AI synthesis |
| MarketAux | 100/day | No rate limit | Best for news data |
| Finnhub | 60/minute | 60 calls/minute | Good for market data |
| API Ninjas | 100k/month | 10k/day | Good for earnings |
| Trading Economics | None | 1000/hour | Premium economic data |

## Fallback Strategy

The AI Synopsis module is designed to work with varying numbers of API keys:

1. **Minimum viable setup**: OpenAI + MarketAux + Finnhub
2. **Recommended setup**: All above + API Ninjas
3. **Full setup**: All APIs for maximum data coverage

If APIs are unavailable:
- Module gracefully handles failed API calls
- Uses cached data when possible  
- Provides fallback synopsis based on available data
- Clear error messages guide users to missing setup

## Security Best Practices

1. **Never commit API keys to version control**
2. **Use environment variables only**
3. **Rotate keys regularly**
4. **Monitor API usage and costs**
5. **Set up billing alerts**

## Testing API Setup

You can test your API setup by calling the health endpoint:
```bash
curl -H "Content-Type: application/json" \
     -X GET \
     http://localhost:5000/api/ai-synopsis/health
```

This will show the status of all configured APIs.

## Cost Management

### Expected Monthly Costs (based on daily usage)
- **Light usage** (1-2 synopsis/day): $5-15/month
- **Regular usage** (5-10 synopsis/day): $15-40/month  
- **Heavy usage** (20+ synopsis/day): $40-100/month

### Cost Optimization Tips
1. Use caching effectively (30-minute cache default)
2. Avoid unnecessary force refreshes
3. Monitor API usage via dashboards
4. Start with free tiers and upgrade as needed
5. Use fewer APIs if cost is a concern

## Troubleshooting

### Common Issues

**"Failed to generate synopsis"**
- Check OpenAI API key is valid and has credits
- Verify internet connectivity

**"Rate limited"** 
- Wait for rate limit to reset
- Consider upgrading API plan
- Check if multiple instances are running

**"No data sources available"**
- Verify at least 2-3 API keys are configured
- Check API key validity on provider websites
- Review network firewall settings

**"AI synthesis failed"**
- Check OpenAI account has sufficient credits
- Verify API key has proper permissions
- Review OpenAI service status

### Debug Mode
Set `NODE_ENV=development` to see detailed API call logs and error messages.

## Support

For technical support with the AI Synopsis module:
1. Check this documentation first
2. Review API provider documentation
3. Check the application logs
4. Verify all environment variables are set correctly

The module is designed to be robust and will continue working even with partial API failures, but the quality and completeness of the synopsis will depend on the number of working data sources.