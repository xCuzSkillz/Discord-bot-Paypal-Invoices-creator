const { createCanvas, loadImage } = require('canvas');
const path = require('path');

class CanvasService {
    constructor() {
        // Image paths
        this.invoiceBackgroundPath = path.join(__dirname, '../../Images/inv.png');
        this.paymentBackgroundPath = path.join(__dirname, '../../Images/payment.png');
        
        // EASY POSITIONING CONFIGURATION
        // Modify these X,Y coordinates to position text elements
        this.invoicePositions = {
            username: { x: 140, y: 310 },      // Username
            nickname: { x: 140, y: 330 },      // Nickname (beside username)
            date: { x: 140, y: 350 },          // Invoice date
            amount: { x: 140, y: 390 },        // Base amount
            tax: { x: 140, y: 425 },           // Tax/fee amount
            totalAmount: { x: 140, y: 475 },   // Total amount
            orderId: { x: 430, y: 170 },       // Order/Invoice ID
            service: { x: 140, y: 610 }        // Service/order description
        };
        
        this.paymentPositions = {
            username: { x: 140, y: 310 },      // Username
            nickname: { x: 140, y: 330 },      // Nickname (beside username)
            date: { x: 140, y: 350 },          // Invoice date
            amount: { x: 140, y: 390 },        // Base amount
            tax: { x: 140, y: 425 },           // Tax/fee amount
            totalAmount: { x: 140, y: 475 },   // Total amount
            orderId: { x: 430, y: 170 },       // Order/Invoice ID
            service: { x: 140, y: 610 }        // Service/order description
        };
        
        // Text styling
        this.textStyle = {
            font: '24px Poppins',
            color: '#FFFFFF',  // White color
            align: 'left'
        };
    }

    async createInvoiceCanvas(totalAmount, service, user, invoiceData = null) {
        try {
            // Load background image
            const backgroundImage = await loadImage(this.invoiceBackgroundPath);
            
            // Create canvas with background image dimensions
            const canvas = createCanvas(backgroundImage.width, backgroundImage.height);
            const ctx = canvas.getContext('2d');
            
            // Draw background
            ctx.drawImage(backgroundImage, 0, 0);
            
            // Set text style
            ctx.font = this.textStyle.font;
            ctx.fillStyle = this.textStyle.color;
            ctx.textAlign = this.textStyle.align;
            
            // Draw text data (you can easily modify X,Y positions above)
            // Username and nickname on same line
            const nickname = user.globalName || user.username; // Discord global name or fallback to username
            const userDisplay = `${user.username} (${nickname})`;
            ctx.fillText(userDisplay, this.invoicePositions.username.x, this.invoicePositions.username.y);
            
            // Date
            const invoiceDate = new Date().toLocaleDateString('en-US', { 
                year: 'numeric', 
                month: 'short', 
                day: 'numeric' 
            });
            ctx.fillText(invoiceDate, this.invoicePositions.date.x, this.invoicePositions.date.y);
            
            // Amount (base amount)
            const baseAmount = invoiceData?.baseAmount || (totalAmount / 1.0495); // Reverse calculate if not provided
            ctx.fillText(`$${baseAmount.toFixed(2)}`, this.invoicePositions.amount.x, this.invoicePositions.amount.y);
            
            // Tax amount (fees)
            const taxAmount = invoiceData?.feeAmount || (totalAmount - baseAmount);
            ctx.fillText(`$${taxAmount.toFixed(2)}`, this.invoicePositions.tax.x, this.invoicePositions.tax.y);
            
            // Total amount
            ctx.fillText(`$${totalAmount.toFixed(2)}`, this.invoicePositions.totalAmount.x, this.invoicePositions.totalAmount.y);
            
            // Order ID (smaller font)
            const orderId = invoiceData?.id || 'N/A';
            ctx.font = '18px Poppins'; // Smaller font for order ID
            ctx.fillText(orderId, this.invoicePositions.orderId.x, this.invoicePositions.orderId.y);
            ctx.font = this.textStyle.font; // Reset to normal font
            
            // Service/Order
            ctx.fillText(service, this.invoicePositions.service.x, this.invoicePositions.service.y);
            
            return canvas.toBuffer();
        } catch (error) {
            console.error('Error creating invoice canvas:', error);
            throw error;
        }
    }

    async createSuccessCanvas(amount, service, user, invoiceData = null) {
        try {
            // Load background image
            const backgroundImage = await loadImage(this.paymentBackgroundPath);
            
            // Create canvas with background image dimensions
            const canvas = createCanvas(backgroundImage.width, backgroundImage.height);
            const ctx = canvas.getContext('2d');
            
            // Draw background
            ctx.drawImage(backgroundImage, 0, 0);
            
            // Set text style
            ctx.font = this.textStyle.font;
            ctx.fillStyle = this.textStyle.color;
            ctx.textAlign = this.textStyle.align;
            
            // Draw text data (exact same as invoice canvas)
            // Username and nickname on same line
            const nickname = user.globalName || user.username; // Discord global name or fallback to username
            const userDisplay = `${user.username} (${nickname})`;
            ctx.fillText(userDisplay, this.paymentPositions.username.x, this.paymentPositions.username.y);
            
            // Date
            const paymentDate = new Date().toLocaleDateString('en-US', { 
                year: 'numeric', 
                month: 'short', 
                day: 'numeric' 
            });
            ctx.fillText(paymentDate, this.paymentPositions.date.x, this.paymentPositions.date.y);
            
            // Amount (base amount)
            const baseAmount = invoiceData?.baseAmount || (amount / 1.0495); // Reverse calculate if not provided
            ctx.fillText(`$${baseAmount.toFixed(2)}`, this.paymentPositions.amount.x, this.paymentPositions.amount.y);
            
            // Tax amount (fees)
            const taxAmount = invoiceData?.feeAmount || (amount - baseAmount);
            ctx.fillText(`$${taxAmount.toFixed(2)}`, this.paymentPositions.tax.x, this.paymentPositions.tax.y);
            
            // Total amount
            ctx.fillText(`$${amount.toFixed(2)}`, this.paymentPositions.totalAmount.x, this.paymentPositions.totalAmount.y);
            
            // Order ID (smaller font)
            const orderId = (typeof invoiceData === 'string' ? invoiceData : invoiceData?.id) || 'N/A';
            ctx.font = '18px Poppins'; // Smaller font for order ID
            ctx.fillText(orderId, this.paymentPositions.orderId.x, this.paymentPositions.orderId.y);
            ctx.font = this.textStyle.font; // Reset to normal font
            
            // Service/Order
            ctx.fillText(service, this.paymentPositions.service.x, this.paymentPositions.service.y);
            
            return canvas.toBuffer();
        } catch (error) {
            console.error('Error creating success canvas:', error);
            throw error;
        }
    }

    // Keep this for backward compatibility but use success canvas
    async createFailedCanvas(amount, service, user) {
        return await this.createSuccessCanvas(amount, service, user);
    }

}

module.exports = { CanvasService };