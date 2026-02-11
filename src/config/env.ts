import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";
class EnvConfig {
    awsConfig: pulumi.Config;

    constructor() {
       this.awsConfig = new pulumi.Config("ENV");
    }

    public getAWSProvider() : aws.Provider {
        return new aws.Provider("provider", {
            accessKey: this.awsConfig.requireSecret("accessKey"),
            secretKey: this.awsConfig.requireSecret("secretKey"),
            region: 'us-east-1' as aws.Region,
        });
    }
}

export const ENV = new EnvConfig();
